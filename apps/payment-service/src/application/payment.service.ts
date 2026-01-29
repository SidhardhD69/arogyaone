import { HttpException, HttpStatus } from '@nestjs/common';
import crypto from 'crypto';

import { EventPublisher } from './event-publisher';
import { GatewayAdapter } from './gateway-adapter';
import {
  GatewayProvider,
  PaymentAttemptStatus,
  PaymentIntentRecord,
  PaymentIntentStatus,
  PaymentRepository,
  RefundRecord
} from '../infra/postgres/payment.repository';

export type PaymentIntentView = {
  intentId: string;
  orderId: string;
  amount: number;
  currency: string;
  state: 'CREATED' | 'REQUIRES_ACTION' | 'CAPTURED' | 'FAILED';
};

const IDEMPOTENCY_OWNER = 'payment-service';

const terminalIntentStatuses: PaymentIntentStatus[] = ['CAPTURED', 'FAILED', 'CANCELLED'];

const mapIntentToView = (intent: PaymentIntentRecord): PaymentIntentView => {
  const state = intent.status === 'CANCELLED' ? 'FAILED' : intent.status;
  return {
    intentId: intent.id,
    orderId: intent.order_id,
    amount: Number(intent.amount),
    currency: intent.currency,
    state
  };
};

const computeHash = (input: unknown): string => {
  return crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex');
};

export class PaymentService {
  constructor(
    private readonly repo: PaymentRepository,
    private readonly events: EventPublisher,
    private readonly gateway: GatewayAdapter
  ) {}

  async createIntent(body: { orderId?: string; amount?: number; currency?: string; paymentMethod?: string; idempotencyKey?: string }): Promise<PaymentIntentView> {
    if (!body.orderId?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'orderId is required' }, HttpStatus.BAD_REQUEST);
    }
    if (body.amount === undefined || body.amount === null || Number(body.amount) <= 0) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'amount must be > 0' }, HttpStatus.BAD_REQUEST);
    }
    if (!body.currency?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'currency is required' }, HttpStatus.BAD_REQUEST);
    }

    const scope = 'payments:create_intent';
    const requestHash = computeHash({ orderId: body.orderId, amount: body.amount, currency: body.currency });
    const idempotent = await this.resolveIdempotency<PaymentIntentView>(body.idempotencyKey, scope, requestHash);
    if (idempotent) return idempotent;

    const existing = await this.repo.getIntentByOrderId(body.orderId);
    const intent = existing ?? (await this.repo.createIntent({
      orderId: body.orderId,
      amount: Number(body.amount),
      currency: body.currency,
      paymentMethod: body.paymentMethod,
      gateway: 'TEST_NOOP'
    }));

    const view = mapIntentToView(intent);
    await this.persistIdempotency(body.idempotencyKey, scope, requestHash, view);
    return view;
  }

  async getIntent(intentId: string): Promise<PaymentIntentView> {
    const intent = await this.repo.getIntentById(intentId);
    if (!intent) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'PaymentIntent not found' }, HttpStatus.NOT_FOUND);
    }
    return mapIntentToView(intent);
  }

  async captureIntent(intentId: string, idempotencyKey?: string): Promise<PaymentIntentView> {
    const intent = await this.repo.getIntentById(intentId);
    if (!intent) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'PaymentIntent not found' }, HttpStatus.NOT_FOUND);
    }
    if (terminalIntentStatuses.includes(intent.status)) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Intent is already finalized' }, HttpStatus.CONFLICT);
    }

    const scope = 'payments:capture_intent';
    const requestHash = computeHash({ intentId });
    const idempotent = await this.resolveIdempotency<PaymentIntentView>(idempotencyKey, scope, requestHash);
    if (idempotent) return idempotent;

    await this.repo.addAttempt({ intentId, status: 'CAPTURED' });
    const updated = await this.repo.updateIntentStatus(intentId, ['CREATED', 'REQUIRES_ACTION'], 'CAPTURED');
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Capture rejected' }, HttpStatus.CONFLICT);
    }

    const view = mapIntentToView(updated);
    await this.events.publish({
      name: 'PaymentCaptured',
      payload: {
        orderId: updated.order_id,
        intentId: updated.id,
        amount: Number(updated.amount),
        currency: updated.currency
      }
    });

    await this.persistIdempotency(idempotencyKey, scope, requestHash, view);
    return view;
  }

  async initiateRefund(intentId: string, reason?: string, idempotencyKey?: string): Promise<RefundRecord> {
    const intent = await this.repo.getIntentById(intentId);
    if (!intent) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'PaymentIntent not found' }, HttpStatus.NOT_FOUND);
    }
    if (intent.status !== 'CAPTURED') {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Refund allowed only for captured payments' }, HttpStatus.CONFLICT);
    }

    const scope = 'payments:initiate_refund';
    const requestHash = computeHash({ intentId, reason });
    const idempotent = await this.resolveIdempotency<RefundRecord>(idempotencyKey, scope, requestHash);
    if (idempotent) return idempotent;

    const refund = await this.repo.createRefund({ intentId, amount: Number(intent.amount), currency: intent.currency, reason });

    await this.events.publish({
      name: 'RefundInitiated',
      payload: {
        orderId: intent.order_id,
        intentId: intent.id,
        refundId: refund.id,
        amount: Number(refund.amount),
        currency: refund.currency,
        reason: refund.reason ?? undefined
      }
    });

    await this.persistIdempotency(idempotencyKey, scope, requestHash, refund);
    return refund;
  }

  async handleWebhook(gateway: GatewayProvider, signature: string | undefined, payload: string): Promise<void> {
    const sharedSecret = process.env.WEBHOOK_SHARED_SECRET;
    const payloadHash = computeHash(payload);
    if (!this.gateway.verifySignature(payload, signature, sharedSecret)) {
      await this.repo.recordWebhookEvent({
        externalEventId: payloadHash,
        gateway,
        signature,
        payloadHash,
        status: 'REJECTED',
        errorMessage: 'invalid signature'
      });
      throw new HttpException({ code: 'INVALID_SIGNATURE', message: 'Invalid webhook signature' }, HttpStatus.UNAUTHORIZED);
    }

    const parsed = this.gateway.parseEvent(payload);
    if (!parsed) {
      await this.repo.recordWebhookEvent({ externalEventId: payloadHash, gateway, signature, payloadHash, status: 'IGNORED' });
      return;
    }

    const existing = await this.repo.getIntentById(parsed.intentId);
    if (!existing) {
      await this.repo.recordWebhookEvent({ externalEventId: payloadHash, gateway, signature, payloadHash, status: 'IGNORED' });
      return;
    }

    const attemptStatus: PaymentAttemptStatus = parsed.status === 'CAPTURED' ? 'CAPTURED' : 'FAILED';
    await this.repo.addAttempt({
      intentId: parsed.intentId,
      status: attemptStatus,
      gatewayPaymentId: parsed.gatewayPaymentId,
      errorCode: parsed.errorCode,
      errorMessage: parsed.errorMessage
    });

    if (parsed.status === 'CAPTURED') {
      const updated = await this.repo.updateIntentStatus(parsed.intentId, ['CREATED', 'REQUIRES_ACTION'], 'CAPTURED');
      if (updated) {
        await this.events.publish({
          name: 'PaymentCaptured',
          payload: {
            orderId: updated.order_id,
            intentId: updated.id,
            amount: Number(updated.amount),
            currency: updated.currency,
            gatewayPaymentId: parsed.gatewayPaymentId
          }
        });
      }
    } else {
      const updated = await this.repo.updateIntentStatus(parsed.intentId, ['CREATED', 'REQUIRES_ACTION'], 'FAILED', {
        code: parsed.errorCode,
        message: parsed.errorMessage
      });
      if (updated) {
        await this.events.publish({
          name: 'PaymentFailed',
          payload: {
            orderId: updated.order_id,
            intentId: updated.id,
            reason: parsed.errorMessage ?? parsed.errorCode
          }
        });
      }
    }

    await this.repo.recordWebhookEvent({ externalEventId: payloadHash, gateway, signature, payloadHash, status: 'PROCESSED' });
  }

  async adminGetPaymentByOrder(orderId: string) {
    if (!orderId?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'orderId is required' }, HttpStatus.BAD_REQUEST);
    }
    const intent = await this.repo.getIntentByOrderId(orderId);
    if (!intent) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'PaymentIntent not found' }, HttpStatus.NOT_FOUND);
    }
    const attempts = await this.repo.getAttemptsByIntent(intent.id);
    const refunds = await this.repo.getRefundsByIntent(intent.id);
    return {
      intent,
      attempts,
      refunds
    };
  }

  private async resolveIdempotency<T>(key: string | undefined, scope: string, requestHash: string): Promise<T | null> {
    if (!key) return null;
    const existing = await this.repo.getIdempotencyKey(key);
    if (!existing) return null;
    if (existing.scope !== scope || existing.owner !== IDEMPOTENCY_OWNER) {
      throw new HttpException({ code: 'IDEMPOTENCY_MISMATCH', message: 'Idempotency key scope/owner mismatch' }, HttpStatus.CONFLICT);
    }
    if (existing.expires_at.getTime() < Date.now()) {
      throw new HttpException({ code: 'IDEMPOTENCY_EXPIRED', message: 'Idempotency key expired' }, HttpStatus.CONFLICT);
    }
    if (existing.request_hash !== requestHash) {
      throw new HttpException({ code: 'IDEMPOTENCY_REPLAY', message: 'Idempotency key replay with different payload' }, HttpStatus.CONFLICT);
    }
    if (!existing.response_body) return null;
    return JSON.parse(existing.response_body) as T;
  }

  private async persistIdempotency(key: string | undefined, scope: string, requestHash: string, response: unknown): Promise<void> {
    if (!key) return;
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await this.repo.saveIdempotencyKey({
      key,
      scope,
      owner: IDEMPOTENCY_OWNER,
      requestHash,
      responseBody: JSON.stringify(response),
      status: 'stored',
      expiresAt: expires
    });
  }
}

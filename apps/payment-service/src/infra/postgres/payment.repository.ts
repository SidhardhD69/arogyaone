import { Pool } from 'pg';

export type PaymentIntentStatus = 'CREATED' | 'REQUIRES_ACTION' | 'CAPTURED' | 'FAILED' | 'CANCELLED';
export type PaymentAttemptStatus = 'PENDING' | 'REQUIRES_ACTION' | 'AUTHORIZED' | 'CAPTURED' | 'FAILED';
export type RefundStatus = 'REQUESTED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED';
export type GatewayProvider = 'RAZORPAY' | 'TEST_NOOP';

export type PaymentIntentRecord = {
  id: string;
  order_id: string;
  amount: string;
  currency: string;
  status: PaymentIntentStatus;
  payment_method: string | null;
  gateway: GatewayProvider;
  gateway_intent_id: string | null;
  client_secret: string | null;
  requires_action_reason: string | null;
  failure_code: string | null;
  failure_message: string | null;
  created_at: Date;
  updated_at: Date;
  captured_at: Date | null;
  failed_at: Date | null;
  cancelled_at: Date | null;
};

export type PaymentAttemptRecord = {
  id: string;
  intent_id: string;
  status: PaymentAttemptStatus;
  gateway_payment_id: string | null;
  error_code: string | null;
  error_message: string | null;
  created_at: Date;
};

export type RefundRecord = {
  id: string;
  intent_id: string;
  amount: string;
  currency: string;
  status: RefundStatus;
  reason: string | null;
  gateway_refund_id: string | null;
  failure_code: string | null;
  failure_message: string | null;
  requested_at: Date;
  processed_at: Date | null;
  failed_at: Date | null;
  updated_at: Date;
};

export type IdempotencyKeyRecord = {
  key: string;
  scope: string;
  owner: string;
  request_hash: string;
  response_body: string | null;
  status: string;
  created_at: Date;
  expires_at: Date;
};

export type WebhookEventRecord = {
  id: string;
  external_event_id: string;
  gateway: GatewayProvider;
  signature: string | null;
  payload_hash: string | null;
  status: string;
  received_at: Date;
  processed_at: Date | null;
  error_message: string | null;
};

const schema = 'payments';

const statusTimestampColumn: Partial<Record<PaymentIntentStatus, keyof PaymentIntentRecord>> = {
  CAPTURED: 'captured_at',
  FAILED: 'failed_at',
  CANCELLED: 'cancelled_at'
};

export class PaymentRepository {
  constructor(private readonly pool: Pool) {}

  async getIntentById(intentId: string): Promise<PaymentIntentRecord | null> {
    const result = await this.pool.query<PaymentIntentRecord>(`SELECT * FROM ${schema}.payment_intents WHERE id = $1`, [intentId]);
    return result.rows[0] ?? null;
  }

  async getIntentByOrderId(orderId: string): Promise<PaymentIntentRecord | null> {
    const result = await this.pool.query<PaymentIntentRecord>(`SELECT * FROM ${schema}.payment_intents WHERE order_id = $1`, [orderId]);
    return result.rows[0] ?? null;
  }

  async createIntent(input: {
    orderId: string;
    amount: number;
    currency: string;
    paymentMethod?: string;
    gateway: GatewayProvider;
    gatewayIntentId?: string;
    clientSecret?: string;
  }): Promise<PaymentIntentRecord> {
    const result = await this.pool.query<PaymentIntentRecord>(
      `INSERT INTO ${schema}.payment_intents (order_id, amount, currency, status, payment_method, gateway, gateway_intent_id, client_secret)
       VALUES ($1, $2, $3, 'CREATED', $4, $5, $6, $7)
       RETURNING *`,
      [input.orderId, input.amount, input.currency, input.paymentMethod ?? null, input.gateway, input.gatewayIntentId ?? null, input.clientSecret ?? null]
    );
    return result.rows[0];
  }

  async getAttemptsByIntent(intentId: string): Promise<PaymentAttemptRecord[]> {
    const result = await this.pool.query<PaymentAttemptRecord>(
      `SELECT * FROM ${schema}.payment_attempts WHERE intent_id = $1 ORDER BY created_at DESC`,
      [intentId]
    );
    return result.rows;
  }

  async getRefundsByIntent(intentId: string): Promise<RefundRecord[]> {
    const result = await this.pool.query<RefundRecord>(
      `SELECT * FROM ${schema}.refunds WHERE intent_id = $1 ORDER BY requested_at DESC`,
      [intentId]
    );
    return result.rows;
  }

  async addAttempt(input: {
    intentId: string;
    status: PaymentAttemptStatus;
    gatewayPaymentId?: string;
    errorCode?: string;
    errorMessage?: string;
  }): Promise<PaymentAttemptRecord> {
    const result = await this.pool.query<PaymentAttemptRecord>(
      `INSERT INTO ${schema}.payment_attempts (intent_id, status, gateway_payment_id, error_code, error_message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [input.intentId, input.status, input.gatewayPaymentId ?? null, input.errorCode ?? null, input.errorMessage ?? null]
    );
    return result.rows[0];
  }

  async updateIntentStatus(intentId: string, allowedFrom: PaymentIntentStatus[], target: PaymentIntentStatus, failure?: { code?: string; message?: string }): Promise<PaymentIntentRecord | null> {
    const sets: string[] = [];
    const params: Array<string | PaymentIntentStatus[] | null> = [];

    sets.push(`status = $${params.length + 1}`);
    params.push(target);

    sets.push('updated_at = NOW()');

    const tsColumn = statusTimestampColumn[target];
    if (tsColumn) {
      sets.push(`${tsColumn} = NOW()`);
    }

    if (failure) {
      sets.push(`failure_code = $${params.length + 1}`);
      params.push(failure.code ?? null);
      sets.push(`failure_message = $${params.length + 1}`);
      params.push(failure.message ?? null);
    }

    const idPosition = params.length + 1;
    const allowedPosition = params.length + 2;
    params.push(intentId);
    params.push(allowedFrom);

    const result = await this.pool.query<PaymentIntentRecord>(
      `UPDATE ${schema}.payment_intents
       SET ${sets.join(', ')}
       WHERE id = $${idPosition} AND status = ANY($${allowedPosition}::${schema}.payment_intent_status[])
       RETURNING *`,
      params
    );
    return result.rows[0] ?? null;
  }

  async createRefund(input: { intentId: string; amount: number; currency: string; reason?: string }): Promise<RefundRecord> {
    const result = await this.pool.query<RefundRecord>(
      `INSERT INTO ${schema}.refunds (intent_id, amount, currency, status, reason)
       VALUES ($1, $2, $3, 'REQUESTED', $4)
       RETURNING *`,
      [input.intentId, input.amount, input.currency, input.reason ?? null]
    );
    return result.rows[0];
  }

  async getIdempotencyKey(key: string): Promise<IdempotencyKeyRecord | null> {
    const result = await this.pool.query<IdempotencyKeyRecord>(
      `SELECT * FROM ${schema}.idempotency_keys WHERE key = $1`,
      [key]
    );
    return result.rows[0] ?? null;
  }

  async saveIdempotencyKey(record: {
    key: string;
    scope: string;
    owner: string;
    requestHash: string;
    responseBody: string;
    status: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.pool.query(
      `INSERT INTO ${schema}.idempotency_keys (key, scope, owner, request_hash, response_body, status, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (key) DO NOTHING`,
      [record.key, record.scope, record.owner, record.requestHash, record.responseBody, record.status, record.expiresAt]
    );
  }

  async recordWebhookEvent(input: {
    externalEventId: string;
    gateway: GatewayProvider;
    signature?: string;
    payloadHash?: string;
    status: string;
    errorMessage?: string;
  }): Promise<void> {
    await this.pool.query(
      `INSERT INTO ${schema}.webhook_events (external_event_id, gateway, signature, payload_hash, status, error_message)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (gateway, external_event_id) DO NOTHING`,
      [input.externalEventId, input.gateway, input.signature ?? null, input.payloadHash ?? null, input.status, input.errorMessage ?? null]
    );
  }
}

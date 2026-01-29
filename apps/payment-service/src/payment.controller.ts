import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { Request } from 'express';

import { PaymentService } from './application/payment.service';
import { GatewayProvider } from './infra/postgres/payment.repository';

@Controller('payments')
export class PaymentController {
  constructor(private readonly payments: PaymentService) {}

  @Post('intents')
  @HttpCode(201)
  async createIntent(@Body() body: { orderId?: string; amount?: number; currency?: string; paymentMethod?: string }, @Req() req: Request) {
    const idempotencyKey = req.headers['idempotency-key'] as string | undefined;
    return this.payments.createIntent({ ...body, idempotencyKey });
  }

  @Get('intents/:id')
  async getIntent(@Param('id') id: string) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.payments.getIntent(id);
  }

  @Post('intents/:id/capture')
  async captureIntent(@Param('id') id: string, @Req() req: Request) {
    const idempotencyKey = req.headers['idempotency-key'] as string | undefined;
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.payments.captureIntent(id, idempotencyKey);
  }
}

@Controller('payments')
export class PaymentInternalController {
  constructor(private readonly payments: PaymentService) {}

  @Get('admin/orders/:orderId')
  async getByOrder(@Param('orderId') orderId: string) {
    return this.payments.adminGetPaymentByOrder(orderId);
  }

  @Post('intents/:id/refunds')
  async initiateRefund(@Param('id') id: string, @Body() body: { reason?: string }, @Req() req: Request) {
    const idempotencyKey = req.headers['idempotency-key'] as string | undefined;
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.payments.initiateRefund(id, body.reason, idempotencyKey);
  }

  @Post('webhooks/:gateway')
  async handleWebhook(@Param('gateway') gateway: GatewayProvider, @Body() body: unknown, @Req() req: Request) {
    const signature = req.headers['x-webhook-signature'] as string | undefined;
    const payload = JSON.stringify(body ?? {});
    if (gateway !== 'RAZORPAY' && gateway !== 'TEST_NOOP') {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'unsupported gateway' }, HttpStatus.BAD_REQUEST);
    }
    await this.payments.handleWebhook(gateway, signature, payload);
    return { status: 'ok' };
  }
}

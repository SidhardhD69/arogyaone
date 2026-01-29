import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import { Request } from 'express';

import { CartUpsertRequest, OrderService } from './application/order.service';

const identityFromRequest = (req: Request): string => {
  const identityId = req.headers['x-identity-id'] as string | undefined;
  if (!identityId) {
    throw new HttpException({ code: 'UNAUTHORIZED', message: 'Missing identity context' }, HttpStatus.UNAUTHORIZED);
  }
  return identityId;
};

@Controller('orders')
export class OrderController {
  constructor(private readonly orders: OrderService) {}

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get('cart')
  async getCart(@Req() req: Request) {
    const userId = identityFromRequest(req);
    return this.orders.getCart(userId);
  }

  @Post('cart')
  async upsertCart(@Req() req: Request, @Body() body: CartUpsertRequest) {
    const userId = identityFromRequest(req);
    if (!body || typeof body !== 'object') {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'Invalid body' }, HttpStatus.BAD_REQUEST);
    }
    return this.orders.upsertCart(userId, body);
  }

  @Post('checkout')
  @HttpCode(200)
  async checkout(
    @Req() req: Request,
    @Body() body: { paymentMethod?: string; addressId?: string; paymentIntentId?: string }
  ) {
    const userId = identityFromRequest(req);
    return this.orders.checkout(userId, body);
  }

  @Get(':id')
  async getOrder(@Req() req: Request, @Param('id') id: string) {
    const userId = identityFromRequest(req);
    return this.orders.getOrder(userId, id);
  }
}

@Controller('admin/orders')
export class AdminOrderController {
  constructor(private readonly orders: OrderService) {}

  @Get()
  async list(
    @Query('status') status?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string
  ) {
    const parsedLimit = limit ? Number(limit) : undefined;
    const parsedOffset = offset ? Number(offset) : undefined;
    return this.orders.adminListOrders({ status, paymentStatus, from, to, limit: parsedLimit, offset: parsedOffset });
  }

  @Get(':id')
  async getOrder(@Param('id') id: string) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.orders.adminGetOrder(id);
  }

  @Post(':id/cancel')
  async cancel(@Param('id') id: string, @Body() body: { reason?: string }) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    const reason = body?.reason;
    return this.orders.adminCancelOrder(id, reason);
  }
}

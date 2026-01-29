import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Param, Post, Query } from '@nestjs/common';

import { DeliveryService } from './application/delivery.service';
import { PartnerType } from './infra/postgres/delivery.repository';

@Controller('delivery')
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get(':orderId/status')
  async getStatus(@Param('orderId') orderId: string) {
    if (!orderId?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'orderId is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.getStatusByOrder(orderId);
  }
}

@Controller('delivery')
export class DeliveryInternalController {
  constructor(private readonly delivery: DeliveryService) {}

  @Post('tasks')
  @HttpCode(201)
  async createTask(@Body() body: { orderId?: string; partnerType?: PartnerType; etaMinutes?: number }) {
    if (!body || typeof body !== 'object') {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'Invalid body' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.createTask(body.orderId ?? '', body.partnerType ?? 'NOOP', body.etaMinutes);
  }

  @Get('tasks')
  async listTasks(
    @Query('status') status?: string,
    @Query('partnerType') partnerType?: string,
    @Query('orderId') orderId?: string,
    @Query('updatedFrom') updatedFrom?: string,
    @Query('updatedTo') updatedTo?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string
  ) {
    return this.delivery.listTasks({
      status,
      partnerType,
      orderId,
      updatedFrom,
      updatedTo,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined
    });
  }

  @Get('tasks/:id')
  async getTask(@Param('id') id: string) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.getTaskById(id);
  }

  @Get('tasks/by-order/:orderId')
  async getTaskByOrder(@Param('orderId') orderId: string) {
    if (!orderId?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'orderId is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.getStatusByOrder(orderId);
  }

  @Post('tasks/:id/assign')
  async assign(@Param('id') id: string, @Body() body: { partnerType?: PartnerType; assigneeId?: string; etaMinutes?: number }) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.assignTask(id, body ?? {});
  }

  @Post('tasks/:id/pickup')
  async pickup(@Param('id') id: string) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.pickup(id);
  }

  @Post('tasks/:id/location')
  async addLocation(@Param('id') id: string, @Body() body: { lat?: number; lng?: number; recordedAt?: string }) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    if (body?.lat === undefined || body?.lng === undefined) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'lat and lng are required' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.addLocation(id, Number(body.lat), Number(body.lng), body.recordedAt);
  }

  @Post('tasks/:id/deliver')
  async deliver(@Param('id') id: string) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.deliver(id);
  }

  @Post('tasks/:id/fail')
  async fail(@Param('id') id: string, @Body() body: { reason?: string }) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.fail(id, body?.reason);
  }

  @Post('tasks/:id/cancel')
  async cancel(@Param('id') id: string, @Body() body: { reason?: string }) {
    if (!id?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'id is required' }, HttpStatus.BAD_REQUEST);
    }
    return this.delivery.cancel(id, body?.reason);
  }
}

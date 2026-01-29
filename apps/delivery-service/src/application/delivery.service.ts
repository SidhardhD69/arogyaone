import { HttpException, HttpStatus } from '@nestjs/common';

import { EventPublisher } from './event-publisher';
import {
  DeliveryRepository,
  DeliveryStatus,
  DeliveryStatusView,
  PartnerType
} from '../infra/postgres/delivery.repository';

const cancellableStates: DeliveryStatus[] = ['CREATED', 'ASSIGNED'];
const failAllowedStates: DeliveryStatus[] = ['CREATED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'];

export class DeliveryService {
  constructor(private readonly repo: DeliveryRepository, private readonly events: EventPublisher) {}

  async createTask(orderId: string, partnerType: PartnerType = 'NOOP', etaMinutes?: number): Promise<DeliveryStatusView> {
    if (!orderId?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'orderId is required' }, HttpStatus.BAD_REQUEST);
    }
    const existing = await this.repo.getTaskByOrderId(orderId);
    const task = existing ?? (await this.repo.createTask(orderId, partnerType, etaMinutes ?? null));
    return this.repo.toStatusView(task);
  }

  async assignTask(taskId: string, input: { partnerType?: PartnerType; assigneeId?: string; etaMinutes?: number }): Promise<DeliveryStatusView> {
    const task = await this.repo.getTask(taskId);
    if (!task) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Task not found' }, HttpStatus.NOT_FOUND);
    }
    const updated = await this.repo.transitionStatus(taskId, ['CREATED'], 'ASSIGNED', {
      partnerType: input.partnerType ?? task.partner_type,
      partnerAssigneeId: input.assigneeId ?? null,
      etaMinutes: input.etaMinutes ?? task.eta_minutes
    });
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Cannot assign from current state' }, HttpStatus.CONFLICT);
    }
    await this.events.publish({
      name: 'DeliveryAssigned',
      payload: {
        orderId: updated.order_id,
        taskId: updated.id,
        partner: updated.partner_type,
        assigneeId: updated.partner_assignee_id ?? undefined,
        etaMinutes: updated.eta_minutes ?? undefined
      }
    });
    return this.repo.toStatusView(updated);
  }

  async pickup(taskId: string): Promise<DeliveryStatusView> {
    const updated = await this.repo.transitionStatus(taskId, ['ASSIGNED'], 'PICKED_UP');
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Cannot pickup from current state' }, HttpStatus.CONFLICT);
    }
    await this.events.publish({
      name: 'DeliveryPickedUp',
      payload: {
        orderId: updated.order_id,
        taskId: updated.id,
        pickedUpAt: updated.picked_up_at ?? new Date().toISOString()
      }
    });
    return this.repo.toStatusView(updated);
  }

  async addLocation(taskId: string, lat: number, lng: number, recordedAt?: string): Promise<DeliveryStatusView> {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'lat/lng required' }, HttpStatus.BAD_REQUEST);
    }
    const task = await this.repo.getTask(taskId);
    if (!task) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Task not found' }, HttpStatus.NOT_FOUND);
    }
    const { task: updated } = await this.repo.addLocation(taskId, lat, lng, recordedAt);
    return this.repo.toStatusView(updated);
  }

  async deliver(taskId: string): Promise<DeliveryStatusView> {
    const updated = await this.repo.transitionStatus(taskId, ['IN_TRANSIT'], 'DELIVERED');
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Cannot deliver from current state' }, HttpStatus.CONFLICT);
    }
    await this.events.publish({
      name: 'DeliveryDelivered',
      payload: {
        orderId: updated.order_id,
        taskId: updated.id,
        deliveredAt: updated.delivered_at ?? new Date().toISOString()
      }
    });
    return this.repo.toStatusView(updated);
  }

  async fail(taskId: string, reason?: string): Promise<DeliveryStatusView> {
    const updated = await this.repo.transitionStatus(taskId, failAllowedStates, 'FAILED', { reason: reason ?? null });
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Cannot fail from current state' }, HttpStatus.CONFLICT);
    }
    await this.events.publish({
      name: 'DeliveryFailed',
      payload: {
        orderId: updated.order_id,
        taskId: updated.id,
        reason: reason ?? undefined
      }
    });
    return this.repo.toStatusView(updated);
  }

  async cancel(taskId: string, reason?: string): Promise<DeliveryStatusView> {
    const updated = await this.repo.transitionStatus(taskId, cancellableStates, 'CANCELLED', { reason: reason ?? null });
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Cannot cancel from current state' }, HttpStatus.CONFLICT);
    }
    return this.repo.toStatusView(updated);
  }

  async getStatusByOrder(orderId: string): Promise<DeliveryStatusView> {
    const task = await this.repo.getTaskByOrderId(orderId);
    if (!task) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Delivery task not found' }, HttpStatus.NOT_FOUND);
    }
    return this.repo.toStatusView(task);
  }

  async getTaskById(taskId: string): Promise<DeliveryStatusView> {
    const task = await this.repo.getTask(taskId);
    if (!task) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Task not found' }, HttpStatus.NOT_FOUND);
    }
    return this.repo.toStatusView(task);
  }

  async listTasks(filters: {
    status?: string;
    partnerType?: string;
    orderId?: string;
    updatedFrom?: string;
    updatedTo?: string;
    limit?: number;
    offset?: number;
  }) {
    return this.repo.listTasks({
      status: filters.status as DeliveryStatus,
      partnerType: filters.partnerType as PartnerType,
      orderId: filters.orderId,
      updatedFrom: filters.updatedFrom,
      updatedTo: filters.updatedTo,
      limit: filters.limit,
      offset: filters.offset
    });
  }
}

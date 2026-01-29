import { Pool, PoolClient } from 'pg';

export type DeliveryStatus = 'CREATED' | 'ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED' | 'CANCELLED';
export type PartnerType = 'INTERNAL' | 'DUNZO' | 'SHADOWFAX' | 'NOOP';

export type DeliveryTaskRecord = {
  id: string;
  order_id: string;
  status: DeliveryStatus;
  partner_type: PartnerType;
  partner_assignee_id: string | null;
  eta_minutes: number | null;
  failure_reason: string | null;
  cancelled_reason: string | null;
  created_at: Date;
  updated_at: Date;
  assigned_at: Date | null;
  picked_up_at: Date | null;
  in_transit_at: Date | null;
  delivered_at: Date | null;
  failed_at: Date | null;
  cancelled_at: Date | null;
};

export type DeliveryLocationRecord = {
  id: string;
  task_id: string;
  lat: string;
  lng: string;
  recorded_at: Date;
  created_at: Date;
};

export type DeliveryStatusView = {
  taskId: string;
  status: DeliveryStatus;
  etaMinutes?: number;
  lastLocation?: {
    lat: number;
    lng: number;
    recordedAt: string;
  };
};

const schema = 'delivery';

const statusTimestampColumn: Partial<Record<DeliveryStatus, keyof DeliveryTaskRecord>> = {
  ASSIGNED: 'assigned_at',
  PICKED_UP: 'picked_up_at',
  IN_TRANSIT: 'in_transit_at',
  DELIVERED: 'delivered_at',
  FAILED: 'failed_at',
  CANCELLED: 'cancelled_at'
};

export class DeliveryRepository {
  constructor(private readonly pool: Pool) {}

  async getTaskByOrderId(orderId: string): Promise<DeliveryTaskRecord | null> {
    const result = await this.pool.query<DeliveryTaskRecord>(
      `SELECT * FROM ${schema}.delivery_tasks WHERE order_id = $1`,
      [orderId]
    );
    return result.rows[0] ?? null;
  }

  async getTask(taskId: string): Promise<DeliveryTaskRecord | null> {
    const result = await this.pool.query<DeliveryTaskRecord>(
      `SELECT * FROM ${schema}.delivery_tasks WHERE id = $1`,
      [taskId]
    );
    return result.rows[0] ?? null;
  }

  async createTask(orderId: string, partnerType: PartnerType = 'NOOP', etaMinutes?: number | null): Promise<DeliveryTaskRecord> {
    const result = await this.pool.query<DeliveryTaskRecord>(
      `INSERT INTO ${schema}.delivery_tasks (order_id, status, partner_type, eta_minutes)
       VALUES ($1, 'CREATED', $2, $3)
       ON CONFLICT (order_id) DO UPDATE SET order_id = EXCLUDED.order_id
       RETURNING *`,
      [orderId, partnerType, etaMinutes ?? null]
    );
    return result.rows[0];
  }

  async transitionStatus(
    taskId: string,
    allowedFrom: DeliveryStatus[],
    target: DeliveryStatus,
    options?: { etaMinutes?: number | null; partnerType?: PartnerType; partnerAssigneeId?: string | null; reason?: string | null },
    client?: PoolClient
  ): Promise<DeliveryTaskRecord | null> {
    const runner = client ?? this.pool;
    const sets: string[] = ['updated_at = NOW()'];
    const params: Array<string | number | DeliveryStatus[] | PartnerType | null> = [];

    sets.push(`status = $${params.length + 1}`);
    params.push(target);

    const tsColumn = statusTimestampColumn[target];
    if (tsColumn) {
      sets.push(`${tsColumn} = NOW()`);
    }

    if (options) {
      if (Object.prototype.hasOwnProperty.call(options, 'etaMinutes')) {
        sets.push(`eta_minutes = $${params.length + 1}`);
        params.push(options.etaMinutes ?? null);
      }
      if (options.partnerType) {
        sets.push(`partner_type = $${params.length + 1}`);
        params.push(options.partnerType);
      }
      if (Object.prototype.hasOwnProperty.call(options, 'partnerAssigneeId')) {
        sets.push(`partner_assignee_id = $${params.length + 1}`);
        params.push(options.partnerAssigneeId ?? null);
      }
      if (target === 'FAILED' && Object.prototype.hasOwnProperty.call(options, 'reason')) {
        sets.push(`failure_reason = $${params.length + 1}`);
        params.push(options.reason ?? null);
      }
      if (target === 'CANCELLED' && Object.prototype.hasOwnProperty.call(options, 'reason')) {
        sets.push(`cancelled_reason = $${params.length + 1}`);
        params.push(options.reason ?? null);
      }
    }

    const idPosition = params.length + 1;
    const allowedPosition = params.length + 2;
    params.push(taskId);
    params.push(allowedFrom);

    const result = await runner.query<DeliveryTaskRecord>(
      `UPDATE ${schema}.delivery_tasks
       SET ${sets.join(', ')}
       WHERE id = $${idPosition} AND status = ANY($${allowedPosition}::${schema}.delivery_status[])
       RETURNING *`,
      params
    );
    return result.rows[0] ?? null;
  }

  async addLocation(taskId: string, lat: number, lng: number, recordedAt?: string): Promise<{ task: DeliveryTaskRecord; location: DeliveryLocationRecord }> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const task = await this.getTask(taskId);
      if (!task) {
        throw new Error('TASK_NOT_FOUND');
      }

      const locationInsert = await client.query<DeliveryLocationRecord>(
        `INSERT INTO ${schema}.delivery_locations (task_id, lat, lng, recorded_at)
         VALUES ($1, $2, $3, COALESCE($4, NOW()))
         RETURNING *`,
        [taskId, lat, lng, recordedAt ?? null]
      );

      let updatedTask = task;
      if (task.status === 'PICKED_UP') {
        const transitioned = await this.transitionStatus(taskId, ['PICKED_UP'], 'IN_TRANSIT', {}, client);
        updatedTask = transitioned ?? task;
      }

      await client.query('COMMIT');
      return { task: updatedTask, location: locationInsert.rows[0] };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listTasks(filters: {
    status?: DeliveryStatus;
    partnerType?: PartnerType;
    orderId?: string;
    updatedFrom?: string;
    updatedTo?: string;
    limit?: number;
    offset?: number;
  }): Promise<DeliveryTaskRecord[]> {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (filters.status) {
      conditions.push(`status = $${params.length + 1}`);
      params.push(filters.status);
    }
    if (filters.partnerType) {
      conditions.push(`partner_type = $${params.length + 1}`);
      params.push(filters.partnerType);
    }
    if (filters.orderId) {
      conditions.push(`order_id = $${params.length + 1}`);
      params.push(filters.orderId);
    }
    if (filters.updatedFrom) {
      conditions.push(`updated_at >= $${params.length + 1}`);
      params.push(filters.updatedFrom);
    }
    if (filters.updatedTo) {
      conditions.push(`updated_at <= $${params.length + 1}`);
      params.push(filters.updatedTo);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = Math.min(filters.limit ?? 50, 100);
    const offset = Math.max(filters.offset ?? 0, 0);

    const result = await this.pool.query<DeliveryTaskRecord>(
      `SELECT * FROM ${schema}.delivery_tasks ${where}
       ORDER BY updated_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return result.rows;
  }

  async getLatestLocation(taskId: string): Promise<DeliveryLocationRecord | null> {
    const result = await this.pool.query<DeliveryLocationRecord>(
      `SELECT * FROM ${schema}.delivery_locations WHERE task_id = $1 ORDER BY recorded_at DESC LIMIT 1`,
      [taskId]
    );
    return result.rows[0] ?? null;
  }

  async toStatusView(task: DeliveryTaskRecord): Promise<DeliveryStatusView> {
    const lastLocation = await this.getLatestLocation(task.id);
    return {
      taskId: task.id,
      status: task.status,
      etaMinutes: task.eta_minutes ?? undefined,
      lastLocation: lastLocation
        ? {
            lat: Number(lastLocation.lat),
            lng: Number(lastLocation.lng),
            recordedAt: lastLocation.recorded_at.toISOString()
          }
        : undefined
    };
  }
}

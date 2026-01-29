import { Pool, PoolClient } from 'pg';

import { CartItemRecord } from './cart.repository';

export type OrderStatus = 'PLACED' | 'CONFIRMED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'REQUIRES_ACTION' | 'CAPTURED' | 'FAILED';

export type OrderRecord = {
  id: string;
  user_id: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  total_amount: string;
  currency: string;
  payment_intent_id: string | null;
  payment_method: string | null;
  address_id: string | null;
  created_at: Date;
  updated_at: Date;
  confirmed_at: Date | null;
  paid_at: Date | null;
  shipped_at: Date | null;
  delivered_at: Date | null;
  cancelled_at: Date | null;
  cancellation_reason: string | null;
};

export type OrderItemRecord = {
  id: string;
  order_id: string;
  product_id: string;
  catalog_ref: string | null;
  product_name: string | null;
  brand: string | null;
  product_type: string | null;
  quantity: number;
  unit_price_snapshot: string;
  currency: string;
  requires_prescription: boolean;
  created_at: Date;
};

export type OrderView = {
  orderId: string;
  userId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  currency: string;
  paymentIntentId?: string;
  paymentMethod?: string;
  addressId?: string;
  items: Array<{
    productId: string;
    catalogRef?: string;
    productName?: string;
    brand?: string;
    productType?: string;
    quantity: number;
    unitPrice: number;
    currency: string;
    requiresPrescription: boolean;
  }>;
};

export type OrderListItem = {
  orderId: string;
  userId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  currency: string;
  createdAt: Date;
};

const schema = 'orders';

type Queryable = Pick<Pool, 'query'>;

const statusTimestampColumn: Partial<Record<OrderStatus, keyof OrderRecord>> = {
  CONFIRMED: 'confirmed_at',
  SHIPPED: 'shipped_at',
  DELIVERED: 'delivered_at',
  CANCELLED: 'cancelled_at'
};

const paymentTimestampColumn: Partial<Record<PaymentStatus, keyof OrderRecord>> = {
  CAPTURED: 'paid_at'
};

export class OrderRepository {
  constructor(private readonly pool: Pool) {}

  async getOrderRecord(orderId: string, executor?: Queryable): Promise<OrderRecord | null> {
    const runner = executor ?? this.pool;
    const result = await runner.query<OrderRecord>(`SELECT * FROM ${schema}.orders WHERE id = $1`, [orderId]);
    return result.rows[0] ?? null;
  }

  async getOrderWithItems(orderId: string, executor?: Queryable): Promise<{ order: OrderRecord; items: OrderItemRecord[] } | null> {
    const runner = executor ?? this.pool;
    const order = await this.getOrderRecord(orderId, runner);
    if (!order) return null;
    const itemsResult = await runner.query<OrderItemRecord>(
      `SELECT * FROM ${schema}.order_items WHERE order_id = $1 ORDER BY created_at ASC`,
      [orderId]
    );
    return { order, items: itemsResult.rows };
  }

  async createOrderFromCart(
    userId: string,
    cartId: string,
    cartItems: CartItemRecord[],
    input: { paymentMethod: string; addressId: string; paymentIntentId?: string }
  ): Promise<{ orderId: string }> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const totalAmount = cartItems.reduce((sum, item) => sum + Number(item.price_snapshot) * item.quantity, 0);
      const orderInsert = await client.query<OrderRecord>(
        `INSERT INTO ${schema}.orders (user_id, status, payment_status, total_amount, currency, payment_intent_id, payment_method, address_id)
         VALUES ($1, 'PLACED', 'PENDING', $2, $3, $4, $5, $6)
         RETURNING *`,
        [userId, totalAmount, cartItems[0]?.currency ?? 'INR', input.paymentIntentId ?? null, input.paymentMethod, input.addressId]
      );
      const orderId = orderInsert.rows[0].id;

      for (const item of cartItems) {
        await client.query(
          `INSERT INTO ${schema}.order_items (order_id, product_id, catalog_ref, product_name, brand, product_type, quantity, unit_price_snapshot, currency, requires_prescription)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            orderId,
            item.product_id,
            item.catalog_ref ?? null,
            item.product_name ?? null,
            item.brand ?? null,
            item.product_type ?? null,
            item.quantity,
            item.price_snapshot,
            item.currency,
            item.requires_prescription
          ]
        );
      }

      await client.query(`UPDATE ${schema}.carts SET status = 'CHECKED_OUT', updated_at = NOW() WHERE id = $1`, [cartId]);
      await client.query('COMMIT');
      return { orderId };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getOrderById(orderId: string): Promise<OrderView | null> {
    const data = await this.getOrderWithItems(orderId);
    if (!data) return null;
    return this.toView(data.order, data.items);
  }

  async listOrders(filters: {
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
  }): Promise<OrderListItem[]> {
    const conditions: string[] = [];
    const params: Array<string | Date> = [];

    if (filters.status) {
      conditions.push(`status = $${params.length + 1}`);
      params.push(filters.status);
    }
    if (filters.paymentStatus) {
      conditions.push(`payment_status = $${params.length + 1}`);
      params.push(filters.paymentStatus);
    }
    if (filters.from) {
      conditions.push(`created_at >= $${params.length + 1}`);
      params.push(filters.from);
    }
    if (filters.to) {
      conditions.push(`created_at <= $${params.length + 1}`);
      params.push(filters.to);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = Math.min(filters.limit ?? 50, 100);
    const offset = Math.max(filters.offset ?? 0, 0);

    const result = await this.pool.query<OrderRecord>(
      `SELECT * FROM ${schema}.orders ${where}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return result.rows.map((row) => this.toListItem(row));
  }

  async transitionStatus(
    orderId: string,
    allowedFrom: OrderStatus[],
    target: OrderStatus,
    options?: { cancellationReason?: string | null },
    client?: PoolClient
  ): Promise<OrderRecord | null> {
    const executor = client ?? this.pool;
    const params: Array<string | string[] | null> = [target];
    const sets = [`status = $1`, 'updated_at = NOW()'];

    const timestampColumn = statusTimestampColumn[target];
    if (timestampColumn) {
      sets.push(`${timestampColumn} = NOW()`);
    }

    let index = 2;
    if (options && Object.prototype.hasOwnProperty.call(options, 'cancellationReason')) {
      sets.push(`cancellation_reason = $${index}`);
      params.push(options.cancellationReason ?? null);
      index += 1;
    }

    params.push(orderId);
    const orderIdParam = index;
    index += 1;

    params.push(allowedFrom);
    const allowedParam = index;

    const result = await executor.query<OrderRecord>(
      `UPDATE ${schema}.orders
       SET ${sets.join(', ')}
       WHERE id = $${orderIdParam} AND status = ANY($${allowedParam}::${schema}.order_status[])
       RETURNING *`,
      params
    );
    return result.rows[0] ?? null;
  }

  async transitionPaymentStatus(
    orderId: string,
    allowedFrom: PaymentStatus[],
    target: PaymentStatus,
    client?: PoolClient
  ): Promise<OrderRecord | null> {
    const executor = client ?? this.pool;
    const params: Array<string | string[]> = [target];
    const sets = [`payment_status = $1`, 'updated_at = NOW()'];

    const timestampColumn = paymentTimestampColumn[target];
    if (timestampColumn) {
      sets.push(`${timestampColumn} = NOW()`);
    }

    params.push(orderId);
    const orderIdParam = params.length;
    params.push(allowedFrom);
    const allowedParam = params.length;

    const result = await executor.query<OrderRecord>(
      `UPDATE ${schema}.orders
       SET ${sets.join(', ')}
       WHERE id = $${orderIdParam} AND payment_status = ANY($${allowedParam}::${schema}.payment_status[])
       RETURNING *`,
      params
    );
    return result.rows[0] ?? null;
  }

  private toView(order: OrderRecord, items: OrderItemRecord[]): OrderView {
    return {
      orderId: order.id,
      userId: order.user_id,
      status: order.status,
      paymentStatus: order.payment_status,
      totalAmount: Number(order.total_amount),
      currency: order.currency,
      paymentIntentId: order.payment_intent_id ?? undefined,
      paymentMethod: order.payment_method ?? undefined,
      addressId: order.address_id ?? undefined,
      items: items.map((item) => ({
        productId: item.product_id,
        catalogRef: item.catalog_ref ?? undefined,
        productName: item.product_name ?? undefined,
        brand: item.brand ?? undefined,
        productType: item.product_type ?? undefined,
        quantity: item.quantity,
        unitPrice: Number(item.unit_price_snapshot),
        currency: item.currency,
        requiresPrescription: item.requires_prescription
      }))
    };
  }

  private toListItem(order: OrderRecord): OrderListItem {
    return {
      orderId: order.id,
      userId: order.user_id,
      status: order.status,
      paymentStatus: order.payment_status,
      totalAmount: Number(order.total_amount),
      currency: order.currency,
      createdAt: order.created_at
    };
  }
}

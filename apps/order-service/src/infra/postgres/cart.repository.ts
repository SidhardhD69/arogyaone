import { Pool, PoolClient } from 'pg';

export type CartStatus = 'ACTIVE' | 'CHECKED_OUT' | 'ABANDONED';

export type CartRecord = {
  id: string;
  user_id: string;
  status: CartStatus;
  created_at: Date;
  updated_at: Date;
};

export type CartItemRecord = {
  id: string;
  cart_id: string;
  product_id: string;
  catalog_ref: string | null;
  product_name: string | null;
  brand: string | null;
  product_type: string | null;
  quantity: number;
  price_snapshot: string;
  currency: string;
  requires_prescription: boolean;
  created_at: Date;
};

export type CartItem = {
  id: string;
  productId: string;
  quantity: number;
  priceSnapshot: number;
  currency: string;
  requiresPrescription: boolean;
  catalogRef?: string;
  productName?: string;
  brand?: string;
  productType?: string;
};

export type Cart = {
  cartId: string;
  userId: string;
  status: CartStatus;
  items: CartItem[];
};

export type CartItemUpsert = {
  productId: string;
  quantity: number;
  priceSnapshot: number;
  currency: string;
  requiresPrescription: boolean;
  catalogRef?: string;
  productName?: string;
  brand?: string;
  productType?: string;
};

const schema = 'orders';

export class CartRepository {
  constructor(private readonly pool: Pool) {}

  async getActiveCart(userId: string): Promise<Cart | null> {
    const cartResult = await this.pool.query<CartRecord>(
      `SELECT id, user_id, status, created_at, updated_at FROM ${schema}.carts WHERE user_id = $1 AND status = 'ACTIVE'`
      ,
      [userId]
    );
    const cart = cartResult.rows[0];
    if (!cart) return null;
    const items = await this.loadItems(cart.id);
    return {
      cartId: cart.id,
      userId: cart.user_id,
      status: cart.status,
      items
    };
  }

  async getCartById(cartId: string): Promise<Cart | null> {
    const cartResult = await this.pool.query<CartRecord>(
      `SELECT id, user_id, status, created_at, updated_at FROM ${schema}.carts WHERE id = $1`,
      [cartId]
    );
    const cart = cartResult.rows[0];
    if (!cart) return null;
    const items = await this.loadItems(cart.id);
    return {
      cartId: cart.id,
      userId: cart.user_id,
      status: cart.status,
      items
    };
  }

  async upsertCart(userId: string, items: CartItemUpsert[]): Promise<Cart> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      let cart = await this.findActiveCart(client, userId);
      if (!cart) {
        const created = await client.query<CartRecord>(
          `INSERT INTO ${schema}.carts (user_id, status) VALUES ($1, 'ACTIVE') RETURNING id, user_id, status, created_at, updated_at`,
          [userId]
        );
        cart = created.rows[0];
      }

      await client.query(`DELETE FROM ${schema}.cart_items WHERE cart_id = $1`, [cart.id]);
      for (const item of items) {
        await client.query(
          `INSERT INTO ${schema}.cart_items (cart_id, product_id, catalog_ref, product_name, brand, product_type, quantity, price_snapshot, currency, requires_prescription)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            cart.id,
            item.productId,
            item.catalogRef ?? null,
            item.productName ?? null,
            item.brand ?? null,
            item.productType ?? null,
            item.quantity,
            item.priceSnapshot,
            item.currency,
            item.requiresPrescription
          ]
        );
      }

      await client.query('COMMIT');

      return {
        cartId: cart.id,
        userId: cart.user_id,
        status: cart.status,
        items: items.map((it, idx) => ({
          id: `${cart!.id}-${idx}`,
          productId: it.productId,
          quantity: it.quantity,
          priceSnapshot: it.priceSnapshot,
          currency: it.currency,
          requiresPrescription: it.requiresPrescription
        }))
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async markCartStatus(cartId: string, status: CartStatus, client?: PoolClient): Promise<void> {
    const executor = client ?? this.pool;
    await executor.query(`UPDATE ${schema}.carts SET status = $1, updated_at = NOW() WHERE id = $2`, [status, cartId]);
  }

  async loadItems(cartId: string, client?: PoolClient): Promise<CartItem[]> {
    const executor = client ?? this.pool;
    const result = await executor.query<CartItemRecord>(
      `SELECT id, product_id, catalog_ref, product_name, brand, product_type, quantity, price_snapshot, currency, requires_prescription FROM ${schema}.cart_items WHERE cart_id = $1 ORDER BY created_at ASC`,
      [cartId]
    );
    return result.rows.map((row) => ({
      id: row.id,
      productId: row.product_id,
      quantity: row.quantity,
      priceSnapshot: Number(row.price_snapshot),
      currency: row.currency,
      requiresPrescription: row.requires_prescription,
      catalogRef: row.catalog_ref ?? undefined,
      productName: row.product_name ?? undefined,
      brand: row.brand ?? undefined,
      productType: row.product_type ?? undefined
    }));
  }

  async getCartItemSnapshots(cartId: string, client?: PoolClient): Promise<CartItemRecord[]> {
    const executor = client ?? this.pool;
    const result = await executor.query<CartItemRecord>(
      `SELECT id, cart_id, product_id, catalog_ref, product_name, brand, product_type, quantity, price_snapshot, currency, requires_prescription, created_at
       FROM ${schema}.cart_items WHERE cart_id = $1 ORDER BY created_at ASC`,
      [cartId]
    );
    return result.rows;
  }

  private async findActiveCart(client: PoolClient, userId: string): Promise<CartRecord | undefined> {
    const result = await client.query<CartRecord>(
      `SELECT id, user_id, status, created_at, updated_at FROM ${schema}.carts WHERE user_id = $1 AND status = 'ACTIVE' FOR UPDATE`,
      [userId]
    );
    return result.rows[0];
  }
}

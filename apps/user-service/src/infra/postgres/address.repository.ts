import { Pool } from 'pg';
import { randomUUID } from 'crypto';

export type AddressRecord = {
  id: string;
  userId: string;
  line1: string;
  line2?: string | null;
  city: string;
  state?: string | null;
  pincode: string;
  lat?: number | null;
  lng?: number | null;
  isDefault: boolean;
  createdAt: Date;
};

export type AddressView = {
  addressId: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  pincode: string;
  lat?: number;
  lng?: number;
  isDefault: boolean;
};

export interface AddressRepository {
  listByUser(userId: string): Promise<AddressView[]>;
  createAddress(userId: string, input: { line1: string; line2?: string; city: string; state?: string; pincode: string; lat?: number; lng?: number; isDefault?: boolean }): Promise<AddressView>;
}

export class PgAddressRepository implements AddressRepository {
  constructor(private readonly pool: Pool, private readonly schema = 'user') {}

  async listByUser(userId: string): Promise<AddressView[]> {
    const query = `SELECT id, user_id AS "userId", city, pincode, lat, lng, is_default AS "isDefault", created_at AS "createdAt"
      , line1, line2, state FROM ${this.schema}.addresses WHERE user_id = $1 ORDER BY created_at ASC`;
    const result = await this.pool.query(query, [userId]);
    return result.rows.map((row) => this.toView(row));
  }

  async createAddress(
    userId: string,
    input: { line1: string; line2?: string; city: string; state?: string; pincode: string; lat?: number; lng?: number; isDefault?: boolean }
  ): Promise<AddressView> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const hasDefault = await client.query(`SELECT 1 FROM ${this.schema}.addresses WHERE user_id = $1 AND is_default = TRUE LIMIT 1`, [userId]);
      const makeDefault = input.isDefault === true || hasDefault.rowCount === 0;
      if (makeDefault) {
        await client.query(`UPDATE ${this.schema}.addresses SET is_default = FALSE WHERE user_id = $1 AND is_default = TRUE`, [userId]);
      }

      const id = randomUUID();
      const insert = await client.query(
        `INSERT INTO ${this.schema}.addresses (id, user_id, line1, line2, city, state, pincode, lat, lng, is_default) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id, user_id AS "userId", line1, line2, city, state, pincode, lat, lng, is_default AS "isDefault", created_at AS "createdAt"`,
        [
          id,
          userId,
          input.line1,
          input.line2 ?? null,
          input.city,
          input.state ?? null,
          input.pincode,
          input.lat ?? null,
          input.lng ?? null,
          makeDefault
        ]
      );
      await client.query('COMMIT');
      return this.toView(insert.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private toView(row: AddressRecord): AddressView {
    return {
      addressId: row.id,
      line1: row.line1,
      line2: row.line2 ?? undefined,
      city: row.city,
      state: row.state ?? undefined,
      pincode: row.pincode,
      lat: row.lat ?? undefined,
      lng: row.lng ?? undefined,
      isDefault: row.isDefault
    };
  }
}

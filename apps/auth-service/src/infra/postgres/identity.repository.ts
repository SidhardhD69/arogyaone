import { randomUUID } from 'crypto';
import { Pool } from 'pg';

export type Identity = {
  id: string;
  phone?: string | null;
  email?: string | null;
  status: 'ACTIVE' | 'BLOCKED';
};

export interface IdentityRepository {
  findByIdentifier(channel: 'phone' | 'email', identifier: string): Promise<Identity | null>;
  findById(id: string): Promise<Identity | null>;
  createIdentity(channel: 'phone' | 'email', identifier: string): Promise<Identity>;
}

export class PgIdentityRepository implements IdentityRepository {
  constructor(private readonly pool: Pool, private readonly schema = 'auth') {}

  async findByIdentifier(channel: 'phone' | 'email', identifier: string): Promise<Identity | null> {
    const column = channel === 'phone' ? 'phone' : 'email';
    const query = `SELECT id, phone, email, status FROM ${this.schema}.identities WHERE ${column} = $1 LIMIT 1`;
    const result = await this.pool.query(query, [identifier]);
    if (result.rowCount === 0) {
      return null;
    }
    return result.rows[0];
  }

  async findById(id: string): Promise<Identity | null> {
    const query = `SELECT id, phone, email, status FROM ${this.schema}.identities WHERE id = $1 LIMIT 1`;
    const result = await this.pool.query(query, [id]);
    if (result.rowCount === 0) {
      return null;
    }
    return result.rows[0];
  }

  async createIdentity(channel: 'phone' | 'email', identifier: string): Promise<Identity> {
    const id = randomUUID();
    const phone = channel === 'phone' ? identifier : null;
    const email = channel === 'email' ? identifier : null;
    const query = `INSERT INTO ${this.schema}.identities (id, phone, email, status) VALUES ($1, $2, $3, 'ACTIVE')
      ON CONFLICT (${channel}) DO UPDATE SET status = EXCLUDED.status RETURNING id, phone, email, status`;
    const result = await this.pool.query(query, [id, phone, email]);
    return result.rows[0];
  }
}

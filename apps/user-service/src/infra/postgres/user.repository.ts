import { Pool } from 'pg';
import { randomUUID } from 'crypto';

export type UserRecord = {
  id: string;
  identityId: string;
  name: string;
  dob?: Date | null;
  gender?: string | null;
  createdAt: Date;
};

export interface UserRepository {
  findByIdentityId(identityId: string): Promise<UserRecord | null>;
  createUser(identityId: string, data: { name: string; dob?: Date | null; gender?: string | null }): Promise<UserRecord>;
  updateUser(id: string, data: { name?: string; dob?: Date | null; gender?: string | null }): Promise<UserRecord>;
}

export class PgUserRepository implements UserRepository {
  constructor(private readonly pool: Pool, private readonly schema = 'user') {}

  async findByIdentityId(identityId: string): Promise<UserRecord | null> {
    const query = `SELECT id, identity_id AS "identityId", name, dob, gender, created_at AS "createdAt" FROM ${this.schema}.users WHERE identity_id = $1 LIMIT 1`;
    const result = await this.pool.query(query, [identityId]);
    if (result.rowCount === 0) {
      return null;
    }
    return result.rows[0];
  }

  async createUser(identityId: string, data: { name: string; dob?: Date | null; gender?: string | null }): Promise<UserRecord> {
    const id = randomUUID();
    const query = `INSERT INTO ${this.schema}.users (id, identity_id, name, dob, gender) VALUES ($1, $2, $3, $4, $5)
      RETURNING id, identity_id AS "identityId", name, dob, gender, created_at AS "createdAt"`;
    const result = await this.pool.query(query, [id, identityId, data.name, data.dob ?? null, data.gender ?? null]);
    return result.rows[0];
  }

  async updateUser(id: string, data: { name?: string; dob?: Date | null; gender?: string | null }): Promise<UserRecord> {
    const query = `UPDATE ${this.schema}.users SET name = COALESCE($2, name), dob = COALESCE($3, dob), gender = COALESCE($4, gender)
      WHERE id = $1 RETURNING id, identity_id AS "identityId", name, dob, gender, created_at AS "createdAt"`;
    const result = await this.pool.query(query, [id, data.name ?? null, data.dob ?? null, data.gender ?? null]);
    return result.rows[0];
  }
}

import { Pool } from 'pg';

export type SessionRecord = {
  id: string;
  identityId: string;
  deviceFingerprint: string;
  expiresAt: Date;
  createdAt: Date;
};

export interface SessionRepository {
  createSession(session: Omit<SessionRecord, 'createdAt'>): Promise<void>;
  findValidById(id: string): Promise<SessionRecord | null>;
  deleteSession(id: string): Promise<void>;
}

export class PgSessionRepository implements SessionRepository {
  constructor(private readonly pool: Pool, private readonly schema = 'auth') {}

  async createSession(session: Omit<SessionRecord, 'createdAt'>): Promise<void> {
    const query = `INSERT INTO ${this.schema}.sessions (id, identity_id, device_fingerprint, expires_at) VALUES ($1, $2, $3, $4)`;
    await this.pool.query(query, [session.id, session.identityId, session.deviceFingerprint, session.expiresAt]);
  }

  async findValidById(id: string): Promise<SessionRecord | null> {
    const query = `SELECT id, identity_id AS "identityId", device_fingerprint AS "deviceFingerprint", expires_at AS "expiresAt", created_at AS "createdAt"
      FROM ${this.schema}.sessions WHERE id = $1 AND expires_at > NOW() LIMIT 1`;
    const result = await this.pool.query(query, [id]);
    if (result.rowCount === 0) {
      return null;
    }
    return result.rows[0];
  }

  async deleteSession(id: string): Promise<void> {
    const query = `DELETE FROM ${this.schema}.sessions WHERE id = $1`;
    await this.pool.query(query, [id]);
  }
}

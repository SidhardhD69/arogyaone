import { Pool } from 'pg';

type AdminAuditRecord = {
  id: string;
  actor_id: string;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string;
  correlation_id: string;
  request_id: string | null;
  reason: string | null;
  input_fingerprint: string | null;
  outcome: string;
  error_code: string | null;
  metadata: unknown | null;
  created_at: Date;
};

export type AdminAuditInsert = {
  actorId: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId: string;
  requestId?: string;
  reason?: string;
  inputFingerprint?: string;
  outcome: string;
  errorCode?: string;
  metadata?: Record<string, unknown>;
};

export type AdminAuditQuery = {
  actorId?: string;
  action?: string;
  resourceType?: string;
  resourceId?: string;
  outcome?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};

export class AdminAuditRepository {
  constructor(private readonly pool: Pool) {}

  async insert(entry: AdminAuditInsert): Promise<void> {
    await this.pool.query(
      `INSERT INTO audit.admin_audit_events
       (actor_id, actor_role, action, resource_type, resource_id, correlation_id, request_id, reason, input_fingerprint, outcome, error_code, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        entry.actorId,
        entry.actorRole,
        entry.action,
        entry.resourceType,
        entry.resourceId,
        entry.correlationId,
        entry.requestId ?? null,
        entry.reason ?? null,
        entry.inputFingerprint ?? null,
        entry.outcome,
        entry.errorCode ?? null,
        entry.metadata ?? null
      ]
    );
  }

  async list(query: AdminAuditQuery): Promise<AdminAuditRecord[]> {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (query.actorId) {
      conditions.push(`actor_id = $${params.length + 1}`);
      params.push(query.actorId);
    }
    if (query.action) {
      conditions.push(`action = $${params.length + 1}`);
      params.push(query.action);
    }
    if (query.resourceType) {
      conditions.push(`resource_type = $${params.length + 1}`);
      params.push(query.resourceType);
    }
    if (query.resourceId) {
      conditions.push(`resource_id = $${params.length + 1}`);
      params.push(query.resourceId);
    }
    if (query.outcome) {
      conditions.push(`outcome = $${params.length + 1}`);
      params.push(query.outcome);
    }
    if (query.from) {
      conditions.push(`created_at >= $${params.length + 1}`);
      params.push(query.from);
    }
    if (query.to) {
      conditions.push(`created_at <= $${params.length + 1}`);
      params.push(query.to);
    }

    const limit = Math.min(query.limit ?? 50, 200);
    const offset = query.offset ?? 0;
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT * FROM audit.admin_audit_events ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;

    const result = await this.pool.query<AdminAuditRecord>(sql, [...params, limit, offset]);
    return result.rows;
  }
}

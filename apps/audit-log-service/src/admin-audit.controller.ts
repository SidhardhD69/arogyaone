import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Post, Query } from '@nestjs/common';

import { AdminAuditRepository } from './infra/postgres/admin-audit.repository';

@Controller('admin-audit')
export class AdminAuditController {
  constructor(private readonly audits: AdminAuditRepository) {}

  @Post('events')
  @HttpCode(201)
  async append(@Body() body: unknown) {
    if (!body || typeof body !== 'object') {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'Invalid body' }, HttpStatus.BAD_REQUEST);
    }
    const payload = body as Record<string, unknown>;
    const required = ['actorId', 'actorRole', 'action', 'resourceType', 'resourceId', 'correlationId', 'outcome'];
    for (const field of required) {
      const value = payload[field];
      if (!value || !value.toString().trim()) {
        throw new HttpException({ code: 'INVALID_REQUEST', message: `${field} is required` }, HttpStatus.BAD_REQUEST);
      }
    }

    await this.audits.insert({
      actorId: String(payload.actorId),
      actorRole: String(payload.actorRole),
      action: String(payload.action),
      resourceType: String(payload.resourceType),
      resourceId: String(payload.resourceId),
      correlationId: String(payload.correlationId),
      requestId: payload.requestId as string | undefined,
      reason: payload.reason as string | undefined,
      inputFingerprint: payload.inputFingerprint as string | undefined,
      outcome: String(payload.outcome),
      errorCode: payload.errorCode as string | undefined,
      metadata: payload.metadata as Record<string, unknown> | undefined
    });

    return { status: 'ok' };
  }

  @Get('events')
  async list(
    @Query('actorId') actorId?: string,
    @Query('action') action?: string,
    @Query('resourceType') resourceType?: string,
    @Query('resourceId') resourceId?: string,
    @Query('outcome') outcome?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string
  ) {
    const parsedLimit = limit ? Math.min(Number(limit), 200) : 50;
    const parsedOffset = offset ? Math.max(Number(offset), 0) : 0;
    const rows = await this.audits.list({ actorId, action, resourceType, resourceId, outcome, from, to, limit: parsedLimit, offset: parsedOffset });
    return {
      items: rows.map((row) => ({
        id: row.id,
        actorId: row.actor_id,
        actorRole: row.actor_role,
        action: row.action,
        resourceType: row.resource_type,
        resourceId: row.resource_id,
        correlationId: row.correlation_id,
        requestId: row.request_id ?? undefined,
        reason: row.reason ?? undefined,
        inputFingerprint: row.input_fingerprint ?? undefined,
        outcome: row.outcome,
        errorCode: row.error_code ?? undefined,
        metadata: row.metadata ?? undefined,
        createdAt: row.created_at.toISOString()
      }))
    };
  }
}

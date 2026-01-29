import { Module } from '@nestjs/common';
import { Pool } from 'pg';

import { AdminAuditController } from './admin-audit.controller';
import { HealthController } from './health.controller';
import { AdminAuditRepository } from './infra/postgres/admin-audit.repository';
import { getPool } from './infra/postgres/pool';

@Module({
  controllers: [HealthController, AdminAuditController],
  providers: [
    {
      provide: 'AUDIT_POOL',
      useFactory: (): Pool => getPool('audit')
    },
    {
      provide: AdminAuditRepository,
      useFactory: (pool: Pool): AdminAuditRepository => new AdminAuditRepository(pool),
      inject: ['AUDIT_POOL']
    }
  ]
})
export class AppModule {}

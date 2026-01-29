import { Module } from '@nestjs/common';
import { Pool } from 'pg';

import { EventPublisher, NoopEventPublisher } from './application/event-publisher';
import { GatewayAdapter, NoopGatewayAdapter } from './application/gateway-adapter';
import { PaymentService } from './application/payment.service';
import { HealthController } from './health.controller';
import { PaymentController, PaymentInternalController } from './payment.controller';
import { PaymentRepository } from './infra/postgres/payment.repository';
import { getPool } from './infra/postgres/pool';

@Module({
  controllers: [HealthController, PaymentController, PaymentInternalController],
  providers: [
    {
      provide: 'PAYMENTS_POOL',
      useFactory: (): Pool => getPool('payments')
    },
    {
      provide: PaymentRepository,
      useFactory: (pool: Pool): PaymentRepository => new PaymentRepository(pool),
      inject: ['PAYMENTS_POOL']
    },
    {
      provide: 'EVENT_PUBLISHER',
      useClass: NoopEventPublisher
    },
    {
      provide: 'GATEWAY_ADAPTER',
      useClass: NoopGatewayAdapter
    },
    {
      provide: PaymentService,
      useFactory: (repo: PaymentRepository, events: EventPublisher, gateway: GatewayAdapter): PaymentService =>
        new PaymentService(repo, events, gateway),
      inject: [PaymentRepository, 'EVENT_PUBLISHER', 'GATEWAY_ADAPTER']
    }
  ]
})
export class AppModule {}

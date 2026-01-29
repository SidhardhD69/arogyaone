import { Module } from '@nestjs/common';
import { Pool } from 'pg';

import { DeliveryService } from './application/delivery.service';
import { EventPublisher, NoopEventPublisher } from './application/event-publisher';
import { DeliveryController, DeliveryInternalController } from './delivery.controller';
import { HealthController } from './health.controller';
import { DeliveryRepository } from './infra/postgres/delivery.repository';
import { getPool } from './infra/postgres/pool';

@Module({
  controllers: [HealthController, DeliveryController, DeliveryInternalController],
  providers: [
    {
      provide: 'DELIVERY_POOL',
      useFactory: (): Pool => getPool('delivery')
    },
    {
      provide: DeliveryRepository,
      useFactory: (pool: Pool): DeliveryRepository => new DeliveryRepository(pool),
      inject: ['DELIVERY_POOL']
    },
    {
      provide: 'EVENT_PUBLISHER',
      useClass: NoopEventPublisher
    },
    {
      provide: DeliveryService,
      useFactory: (repo: DeliveryRepository, events: EventPublisher): DeliveryService => new DeliveryService(repo, events),
      inject: [DeliveryRepository, 'EVENT_PUBLISHER']
    }
  ]
})
export class AppModule {}

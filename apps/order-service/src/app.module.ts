import { Module } from '@nestjs/common';
import { Pool } from 'pg';

import { OrderService } from './application/order.service';
import { EventPublisher, NoopEventPublisher } from './application/event-publisher';
import { HealthController } from './health.controller';
import { AdminOrderController, OrderController } from './order.controller';
import { CartRepository } from './infra/postgres/cart.repository';
import { OrderRepository } from './infra/postgres/order.repository';
import { getPool } from './infra/postgres/pool';

@Module({
  controllers: [HealthController, OrderController, AdminOrderController],
  providers: [
    {
      provide: 'ORDERS_POOL',
      useFactory: (): Pool => getPool('orders')
    },
    {
      provide: CartRepository,
      useFactory: (pool: Pool): CartRepository => new CartRepository(pool),
      inject: ['ORDERS_POOL']
    },
    {
      provide: OrderRepository,
      useFactory: (pool: Pool): OrderRepository => new OrderRepository(pool),
      inject: ['ORDERS_POOL']
    },
    {
      provide: 'EVENT_PUBLISHER',
      useClass: NoopEventPublisher
    },
    {
      provide: OrderService,
      useFactory: (carts: CartRepository, orders: OrderRepository, events: EventPublisher): OrderService =>
        new OrderService(carts, orders, events),
      inject: [CartRepository, OrderRepository, 'EVENT_PUBLISHER']
    }
  ]
})
export class AppModule {}

import { Module } from '@nestjs/common';

import { UserController } from './user.controller';
import { HealthController } from './health.controller';
import { UserService } from './application/user.service';
import { NoopEventPublisher } from './application/event-publisher';
import { PgAddressRepository } from './infra/postgres/address.repository';
import { getPool } from './infra/postgres/pool';
import { PgUserRepository } from './infra/postgres/user.repository';

@Module({
  controllers: [HealthController, UserController],
  providers: [
    {
      provide: PgUserRepository,
      useFactory: () => new PgUserRepository(getPool('user'))
    },
    {
      provide: PgAddressRepository,
      useFactory: () => new PgAddressRepository(getPool('user'))
    },
    {
      provide: NoopEventPublisher,
      useClass: NoopEventPublisher
    },
    {
      provide: UserService,
      useFactory: (users: PgUserRepository, addresses: PgAddressRepository, events: NoopEventPublisher) =>
        new UserService(users, addresses, events),
      inject: [PgUserRepository, PgAddressRepository, NoopEventPublisher]
    }
  ]
})
export class AppModule {}

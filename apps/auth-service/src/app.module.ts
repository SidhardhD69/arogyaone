import { Module } from '@nestjs/common';

import { AuthController } from './auth.controller';
import { AuthService } from './application/auth.service';
import { InMemoryEventBus } from './application/event-bus';
import { InMemoryOtpStore } from './application/otp-store';
import { TokenService } from './application/token.service';
import { HealthController } from './health.controller';
import { PgIdentityRepository } from './infra/postgres/identity.repository';
import { getPool } from './infra/postgres/pool';
import { PgSessionRepository } from './infra/postgres/session.repository';

@Module({
  controllers: [HealthController, AuthController],
  providers: [
    {
      provide: PgIdentityRepository,
      useFactory: () => new PgIdentityRepository(getPool('auth'))
    },
    {
      provide: PgSessionRepository,
      useFactory: () => new PgSessionRepository(getPool('auth'))
    },
    {
      provide: InMemoryOtpStore,
      useClass: InMemoryOtpStore
    },
    {
      provide: TokenService,
      useClass: TokenService
    },
    {
      provide: InMemoryEventBus,
      useClass: InMemoryEventBus
    },
    {
      provide: AuthService,
      useFactory: (
        identities: PgIdentityRepository,
        sessions: PgSessionRepository,
        tokenService: TokenService,
        otpStore: InMemoryOtpStore,
        events: InMemoryEventBus
      ) => new AuthService(identities, sessions, tokenService, otpStore, events),
      inject: [PgIdentityRepository, PgSessionRepository, TokenService, InMemoryOtpStore, InMemoryEventBus]
    }
  ]
})
export class AppModule {}

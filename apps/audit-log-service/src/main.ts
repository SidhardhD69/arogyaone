import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';

import { loadDefaultEnv } from '@arogyaone/config';
import { AppModule } from './app.module';
import { runAuditMigrations } from './migrate';

async function bootstrap(): Promise<void> {
  const env = loadDefaultEnv(4010);
  await runAuditMigrations(env.env);
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  await app.listen(env.port);
}

void bootstrap();

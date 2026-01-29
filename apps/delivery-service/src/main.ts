import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';

import { loadDefaultEnv } from '@arogyaone/config';
import { AppModule } from './app.module';
import { runDeliveryMigrations } from './migrate';

async function bootstrap(): Promise<void> {
  const env = loadDefaultEnv();
  const port = Number(process.env.PORT);
  if (!Number.isFinite(port)) {
    throw new Error('PORT is required');
  }

  await runDeliveryMigrations(env.env);
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  await app.listen(port);
}

void bootstrap();

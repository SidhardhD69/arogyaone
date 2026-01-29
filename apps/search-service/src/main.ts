import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';

import { loadDefaultEnv } from '@arogyaone/config';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const env = loadDefaultEnv(4011);
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  await app.listen(env.port);
}

void bootstrap();

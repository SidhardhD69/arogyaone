import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';

import { loadDefaultEnv, ServiceEnvironment } from '@arogyaone/config';

import { AppModule } from './app.module';
import { getPool } from './infra/postgres/pool';
import { getRedis } from './infra/redis/client';

const withTimeout = async <T>(promise: Promise<T>, ms: number): Promise<T> => {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timer!);
  }
};

const requireEnv = (keys: string[]): void => {
  for (const key of keys) {
    if (!process.env[key]) {
      // FATAL is intentional to ensure visibility and a hard stop.
      // eslint-disable-next-line no-console
      console.error(`FATAL: ${key} missing`);
      process.exit(1);
    }
  }
};

async function bootstrap(): Promise<void> {
  const { env }: ServiceEnvironment = loadDefaultEnv();
  requireEnv(['DATABASE_URL', 'REDIS_URL', 'PORT']);

  const port = Number(process.env.PORT);
  if (!Number.isFinite(port)) {
    // eslint-disable-next-line no-console
    console.error('FATAL: PORT must be a number');
    process.exit(1);
  }

  try {
    await withTimeout(getPool('catalog').query('SELECT 1'), 1000);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('FATAL: database unavailable', err);
    process.exit(1);
  }

  try {
    const redis = await withTimeout(getRedis(), 1000);
    await withTimeout(redis.ping(), 500);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('FATAL: redis unavailable', err);
    process.exit(1);
  }

  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  await app.listen(port, '0.0.0.0');
}

void bootstrap();

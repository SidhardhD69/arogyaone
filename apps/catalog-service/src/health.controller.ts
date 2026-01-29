import { Controller, Get } from '@nestjs/common';

import { getPool } from './infra/postgres/pool';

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

@Controller('health')
export class HealthController {
  @Get()
  async health(): Promise<{ status: string; db: string; reason?: string }> {
    try {
      await withTimeout(getPool('catalog').query('SELECT 1'), 500);
      return { status: 'ok', db: 'connected' };
    } catch (err: any) {
      return { status: 'down', db: 'down', reason: err?.message ?? 'unknown' };
    }
  }
}

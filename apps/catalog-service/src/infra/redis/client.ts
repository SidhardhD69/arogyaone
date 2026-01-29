import { createClient, RedisClientType } from 'redis';

let client: RedisClientType | null = null;

export const getRedis = async (): Promise<RedisClientType> => {
  if (client) return client;
  if (!process.env.REDIS_URL) {
    throw new Error('REDIS_URL is required');
  }

  client = createClient({
    url: process.env.REDIS_URL,
    socket: { connectTimeout: 1000 }
  });

  client.on('error', (err) => {
    // Let callers handle connection errors; do not swallow.
    console.error('[redis] client error', err);
  });

  await client.connect();
  return client;
};

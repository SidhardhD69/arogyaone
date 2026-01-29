import { Pool } from 'pg';

let pool: Pool | null = null;

export const getPool = (schema: string): Pool => {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  pool = new Pool({ connectionString });
  pool.on('connect', async (client) => {
    await client.query(`SET search_path TO ${schema}`);
  });
  return pool;
};

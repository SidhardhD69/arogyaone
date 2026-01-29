import { Pool } from 'pg';

const pools: Record<string, Pool> = {};

export const getPool = (schema: string): Pool => {
  if (!pools[schema]) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is required');
    }

    pools[schema] = new Pool({
      connectionString,
      application_name: `catalog-service-${schema}`,
      options: `-c search_path=${schema}`,
      connectionTimeoutMillis: 1000
    });
  }
  return pools[schema];
};

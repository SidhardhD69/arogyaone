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
      application_name: `auth-service-${schema}`,
      // Ensure queries default to the service schema to avoid cross-schema leakage.
      options: `-c search_path=${schema}`
    });
  }
  return pools[schema];
};

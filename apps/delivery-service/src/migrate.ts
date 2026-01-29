import fs from 'fs/promises';
import path from 'path';
import { Client } from 'pg';

import { ServiceEnvironment } from '@arogyaone/config';

const schemaName = 'delivery';
const migrationsDir = path.resolve(__dirname, '..', 'migrations');

const quoteIdent = (value: string): string => `"${value.replace(/"/g, '""')}"`;

export const runDeliveryMigrations = async (environment: ServiceEnvironment['env']): Promise<void> => {
  const shouldRun = process.env.RUN_MIGRATIONS === 'true';
  if (environment === 'production' || !shouldRun) {
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run migrations');
  }

  const migrationFiles = (await fs.readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort();
  if (migrationFiles.length === 0) {
    throw new Error(`No migration files found in ${migrationsDir}`);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${quoteIdent(schemaName)};`);
    await client.query(
      `CREATE TABLE IF NOT EXISTS ${quoteIdent(schemaName)}._migrations (id TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`
    );

    for (const file of migrationFiles) {
      const alreadyApplied = await client.query(
        `SELECT 1 FROM ${quoteIdent(schemaName)}._migrations WHERE id = $1`,
        [file]
      );
      if ((alreadyApplied.rowCount ?? 0) > 0) {
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(`INSERT INTO ${quoteIdent(schemaName)}._migrations (id) VALUES ($1)`, [file]);
        await client.query('COMMIT');
        console.info(`[delivery-migrations] applied ${file}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    await client.end();
  }
};

if (require.main === module) {
  const environment = (process.env.NODE_ENV as ServiceEnvironment['env']) ?? 'development';
  runDeliveryMigrations(environment).catch((error) => {
    console.error('[delivery-migrations] failed', error);
    process.exit(1);
  });
}

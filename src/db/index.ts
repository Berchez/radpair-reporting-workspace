import { attachDatabasePool } from '@vercel/functions';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type AppDatabase = NodePgDatabase<typeof schema>;

let poolInstance: Pool | null = null;
let dbInstance: AppDatabase | null = null;

function resolveConnectionString(): string {
  const url = process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not configured. Copy .env.example to .env.local or configure PostgreSQL.',
    );
  }
  return url;
}

function resolveSslOption(
  connectionString: string,
): { rejectUnauthorized: boolean } | undefined {
  if (connectionString.includes('sslmode=disable')) {
    return undefined;
  }
  try {
    const parsed = new URL(connectionString);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return undefined;
    }
    const rejectUnauthorized = !connectionString.includes('sslmode=no-verify');
    return { rejectUnauthorized };
  } catch {
    return undefined;
  }
}

export function getPool(): Pool {
  if (!poolInstance) {
    const connectionString = resolveConnectionString();
    poolInstance = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
      ssl: resolveSslOption(connectionString),
    });
    attachDatabasePool(poolInstance);
  }
  return poolInstance;
}

export function getDb(): AppDatabase {
  if (!dbInstance) {
    dbInstance = drizzle(getPool(), { schema });
  }
  return dbInstance;
}

export async function closeDb(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
    dbInstance = null;
  }
}

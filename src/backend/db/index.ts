import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('Variable de entorno DATABASE_URL no configurada.');
}

declare global {
  // eslint-disable-next-line no-var
  var __db_client: postgres.Sql | undefined;
}

const client =
  global.__db_client ??
  postgres(connectionString, {
    prepare: false,
    ssl: 'require',
  });

if (process.env.NODE_ENV !== 'production') {
  global.__db_client = client;
}

export const db = drizzle(client, { schema });
export type Database = typeof db;


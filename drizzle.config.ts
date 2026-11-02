import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

config({ path: '.env.local' });
config();

const url =
  process.env.MIGRATION_URL ??
  process.env.DIRECT_URL ??
  process.env.DATABASE_URL;

if (!url) {
  throw new Error(
    'Define MIGRATION_URL, DIRECT_URL o DATABASE_URL para ejecutar Drizzle Kit.',
  );
}

export default defineConfig({
  schema: './src/backend/db/schema.ts',
  out: './src/backend/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url,
  },
  verbose: true,
  strict: true,
});

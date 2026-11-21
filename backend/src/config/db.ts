import { Pool, PoolConfig } from 'pg';
import dotenv from 'dotenv';
import path from 'path';

// Cargar variables de entorno (desde backend/.env y raíz .env)
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const rawConnectionString = process.env.DATABASE_URL || process.env.DIRECT_URL;

if (!rawConnectionString && process.env.VERCEL) {
  console.error('⚠️ [Database] ADVERTENCIA: DATABASE_URL o DIRECT_URL no están configuradas en Vercel. La conexión fallará.');
}

// Normalizar la cadena de conexión eliminando sslmode y ssl del query string
// para que la opción explícita ssl: { rejectUnauthorized: false } del Pool de PostgreSQL
// tenga precedencia sin que pg-connection-string la sobrescriba, permitiendo conectar
// con el pooler de Supabase sin advertencias ni errores de certificado y sin desactivar
// globalmente la verificación TLS en Node.js (NODE_TLS_REJECT_UNAUTHORIZED = '0').
const connectionString = rawConnectionString
  ? rawConnectionString
      .replace(/([?&])sslmode=[^&]+(&|$)/i, (_m, p1, p2) => (p2 === '&' ? p1 : ''))
      .replace(/([?&])ssl=[^&]+(&|$)/i, (_m, p1, p2) => (p2 === '&' ? p1 : ''))
      .replace(/[?&]$/, '')
  : undefined;

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const poolConfig: PoolConfig = connectionString
  ? {
      connectionString,
      ssl: { rejectUnauthorized: false },
      // En serverless limitamos a 2 conexiones; en Render Web Service 10 conexiones es óptimo
      max: isServerless ? 2 : 10,
      idleTimeoutMillis: isServerless ? 5000 : 30000,
      connectionTimeoutMillis: 10000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    }
  : {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'postgres',
      ssl: { rejectUnauthorized: false },
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };

export const pool = new Pool(poolConfig);

pool.on('connect', () => {
  console.log('✅ [Database] Conexión establecida exitosamente con PostgreSQL (Supabase ShearGrid)');
});

pool.on('error', (err: Error) => {
  console.error('❌ [Database] Error inesperado en el cliente del Pool de PostgreSQL:', err);
});

export default pool;

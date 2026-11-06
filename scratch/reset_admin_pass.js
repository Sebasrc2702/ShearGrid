process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
require('dotenv').config({ path: 'backend/.env' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function reset() {
  await pool.query(
    "UPDATE usuarios SET contrasena_hash = '$2b$10$dyALMiEBnTxm4ofTNw2/kOkdcC0EJaP7P.f8VZvHPbwbKqg6wKD7u' WHERE correo = 'superadmin@barberflow.com'"
  );
  console.log('✅ Contraseña restablecida a Admin123* para superadmin@barberflow.com');
  process.exit(0);
}

reset().catch(e => { console.error(e); process.exit(1); });

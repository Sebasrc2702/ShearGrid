process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
require('dotenv').config({ path: 'backend/.env' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function check() {
  const res = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'roles_opcion_permisos'");
  console.log('ROLES_OPCION_PERMISOS COLUMNS:', res.rows);
  const tRes = await pool.query("SELECT id, nombre_comercial, slug_url FROM tenants");
  console.log('TENANTS:', tRes.rows);
  const uRes = await pool.query("SELECT id, nombre_completo, correo, rol, tenant_id FROM usuarios");
  console.log('USUARIOS:', uRes.rows);
  process.exit(0);
}

check().catch(e => { console.error(e); process.exit(1); });

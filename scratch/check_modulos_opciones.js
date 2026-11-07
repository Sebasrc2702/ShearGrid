process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
require('dotenv').config({ path: 'backend/.env' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function check() {
  const m = await pool.query("SELECT * FROM modulos ORDER BY orden");
  console.log('MODULOS:', m.rows);
  const o = await pool.query("SELECT * FROM opciones ORDER BY id_modulo, id");
  console.log('OPCIONES:', o.rows);
  const rm = await pool.query("SELECT * FROM roles_modulos ORDER BY id_rol, id_modulo");
  console.log('ROLES_MODULOS:', rm.rows);
  const ro = await pool.query("SELECT * FROM roles_opcion ORDER BY id_rol, id_opcion");
  console.log('ROLES_OPCION:', ro.rows);
  process.exit(0);
}

check().catch(e => { console.error(e); process.exit(1); });


process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const { Pool } = require('pg');
require('dotenv').config({ path: './backend/.env' });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function run() {
  try {
    const res = await pool.query(`
      SELECT schemaname, tablename, policyname, cmd, qual, with_check 
      FROM pg_policies 
      WHERE qual LIKE '%auth.%' 
         OR qual LIKE '%current_setting%' 
         OR with_check LIKE '%auth.%' 
         OR with_check LIKE '%current_setting%'
      ORDER BY schemaname, tablename, policyname;
    `);
    console.log('POLICIES WITH AUTH/CURRENT_SETTING COUNT:', res.rows.length);
    res.rows.forEach((r) => {
      console.log(`[${r.schemaname}.${r.tablename}] ${r.policyname} (${r.cmd})`);
      console.log('  QUAL:', r.qual);
      if (r.with_check) console.log('  WITH CHECK:', r.with_check);
    });
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

run();

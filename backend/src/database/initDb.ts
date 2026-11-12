import fs from 'fs';
import path from 'path';
import { pool } from '../config/db';

async function initDatabase(): Promise<void> {
  const schemaPath = path.join(__dirname, 'schema.sql');
  console.log('🔄 [initDb] Leyendo archivo de esquema:', schemaPath);

  try {
    const sql = fs.readFileSync(schemaPath, 'utf-8');
    console.log('⏳ [initDb] Ejecutando DDL y semillas en PostgreSQL...');
    await pool.query(sql);
    console.log('✅ [initDb] Base de datos inicializada y poblada exitosamente con tipos INT y datos semilla.');
  } catch (error) {
    console.error('❌ [initDb] Error al ejecutar el script schema.sql:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  initDatabase();
}

export { initDatabase };

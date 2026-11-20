process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const { Pool } = require('pg');
require('dotenv').config({ path: './backend/.env' });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Actualizar opción 12 a 'Flujo de Caja'
    await client.query(`UPDATE opciones SET nombre = 'Flujo de Caja' WHERE id = 12;`);

    // 2. Verificar o crear opción para Reparto por Porcentaje
    const existing = await client.query(
      `SELECT id FROM opciones WHERE ruta = '/finanzas/reparto' OR id = 14;`
    );
    let opcionRepartoId = 14;
    if (existing.rows.length === 0) {
      const ins = await client.query(
        `INSERT INTO opciones (id, id_modulo, nombre, ruta, activo)
         VALUES (14, 5, 'Reparto por Porcentaje', '/finanzas/reparto', true)
         RETURNING id;`
      );
      opcionRepartoId = ins.rows[0].id;
      console.log('✅ Creada nueva opción de Reparto:', opcionRepartoId);
    } else {
      opcionRepartoId = existing.rows[0].id;
      await client.query(
        `UPDATE opciones 
         SET nombre = 'Reparto por Porcentaje', 
             ruta = '/finanzas/reparto', 
             id_modulo = 5, 
             activo = true 
         WHERE id = $1;`,
        [opcionRepartoId]
      );
      console.log('✅ Actualizada opción existente de Reparto:', opcionRepartoId);
    }

    // 3. Asegurar que el módulo 5 (Finanzas & Caja) esté asignado a SUPERADMIN (1) y OWNER (2)
    await client.query(`
      INSERT INTO roles_modulos (id_rol, id_modulo) 
      VALUES (1, 5), (2, 5) 
      ON CONFLICT DO NOTHING;
    `);

    // 4. Asignar opciones 12 y Reparto a roles_opcion para SUPERADMIN (1) y OWNER (2)
    await client.query(
      `INSERT INTO roles_opcion (id_rol, id_opcion) 
       VALUES (1, 12), (2, 12), (1, $1), (2, $1) 
       ON CONFLICT DO NOTHING;`,
      [opcionRepartoId]
    );

    // 5. Configurar permisos granulares en roles_opcion_permisos
    // SUPERADMIN: control total
    await client.query(
      `INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar, puede_eliminar)
       VALUES 
         (1, 12, true, true, true, true),
         (1, $1, true, true, true, true)
       ON CONFLICT (id_rol, id_opcion) 
       DO UPDATE SET puede_consultar = true, puede_crear = true, puede_editar = true, puede_eliminar = true;`,
      [opcionRepartoId]
    );

    // OWNER: consultar, crear y editar
    await client.query(
      `INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar, puede_eliminar)
       VALUES 
         (2, 12, true, true, true, false),
         (2, $1, true, true, true, false)
       ON CONFLICT (id_rol, id_opcion) 
       DO UPDATE SET puede_consultar = true, puede_crear = true, puede_editar = true;`,
      [opcionRepartoId]
    );

    // Sincronizar secuencia de opciones si aplica
    await client.query(`
      SELECT setval(pg_get_serial_sequence('opciones', 'id'), COALESCE(MAX(id), 1)) FROM opciones;
    `);

    await client.query('COMMIT');
    console.log('🚀 Base de datos configurada exitosamente con Flujo de Caja y Reparto por Porcentaje.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error configurando opciones:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run();

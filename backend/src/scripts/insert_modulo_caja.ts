import { pool } from '../config/db';

async function run() {
  console.log('🔄 Registrando módulo Finanzas & Caja en PostgreSQL...');

  // 1. Registrar o actualizar módulo
  await pool.query(`
    INSERT INTO modulos (id, nombre, codigo, orden, activo)
    VALUES (5, 'Finanzas & Caja', 'MOD_FINANZAS', 4, true)
    ON CONFLICT (id) DO UPDATE 
    SET nombre = EXCLUDED.nombre,
        codigo = EXCLUDED.codigo,
        orden = EXCLUDED.orden,
        activo = true;
  `);

  // Asegurar que Configuración quede con orden 5
  await pool.query(`UPDATE modulos SET orden = 5 WHERE id = 2;`);

  // 2. Registrar o actualizar opción
  await pool.query(`
    INSERT INTO opciones (id, id_modulo, nombre, ruta, activo)
    VALUES (12, 5, 'Caja y Liquidación', '/caja', true)
    ON CONFLICT (id) DO UPDATE 
    SET id_modulo = 5,
        nombre = EXCLUDED.nombre,
        ruta = EXCLUDED.ruta,
        activo = true;
  `);

  // 3. Asignar permisos RBAC
  // Rol 1: SUPERADMIN
  await pool.query(`
    INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_crear, puede_editar, puede_consultar, puede_eliminar)
    VALUES (1, 12, true, true, true, true)
    ON CONFLICT DO NOTHING;
  `);

  // Rol 2: OWNER / ADMIN
  await pool.query(`
    INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_crear, puede_editar, puede_consultar, puede_eliminar)
    VALUES (2, 12, true, true, true, false)
    ON CONFLICT DO NOTHING;
  `);

  // Rol 3: BARBER
  await pool.query(`
    INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_crear, puede_editar, puede_consultar, puede_eliminar)
    VALUES (3, 12, true, false, true, false)
    ON CONFLICT DO NOTHING;
  `);

  console.log('✅ Módulo de Caja y Liquidación registrado con éxito con sus permisos RBAC.');
  process.exit(0);
}

run().catch((err) => {
  console.error('❌ Error al registrar módulo:', err);
  process.exit(1);
});

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
require('dotenv').config({ path: 'backend/.env' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function setup() {
  // 1. Insertar o actualizar la opción "Pausas y Bloqueos de Horario" en el módulo Configuración (id_modulo = 2)
  await pool.query(`
    INSERT INTO public.opciones (id, id_modulo, nombre, ruta, activo)
    VALUES (10, 2, 'Pausas y Bloqueos de Horario', '/negocio/bloqueos', TRUE)
    ON CONFLICT (id) DO UPDATE SET
      id_modulo = 2,
      nombre = EXCLUDED.nombre,
      ruta = EXCLUDED.ruta,
      activo = TRUE;
  `);

  // 2. Asegurar que los roles 1 (SUPERADMIN), 2 (OWNER) y 3 (BARBER) tengan el módulo Configuración (id_modulo = 2)
  await pool.query(`
    INSERT INTO public.roles_modulos (id_rol, id_modulo)
    VALUES (1, 2), (2, 2), (3, 2)
    ON CONFLICT DO NOTHING;
  `);

  // 3. Asignar la opción 10 a los roles 1, 2 y 3 en roles_opcion
  await pool.query(`
    INSERT INTO public.roles_opcion (id_rol, id_opcion)
    VALUES (1, 10), (2, 10), (3, 10)
    ON CONFLICT DO NOTHING;
  `);

  // 4. Asignar permisos en roles_opcion_permisos para la opción 10
  await pool.query(`
    INSERT INTO public.roles_opcion_permisos (id_rol, id_opcion, puede_consultar, puede_crear, puede_editar, puede_eliminar)
    VALUES
      (1, 10, TRUE, TRUE, TRUE, TRUE),
      (2, 10, TRUE, TRUE, TRUE, TRUE),
      (3, 10, TRUE, TRUE, TRUE, FALSE)
    ON CONFLICT (id_rol, id_opcion) DO UPDATE SET
      puede_consultar = EXCLUDED.puede_consultar,
      puede_crear = EXCLUDED.puede_crear,
      puede_editar = EXCLUDED.puede_editar;
  `);

  const { rows } = await pool.query("SELECT * FROM public.opciones WHERE id_modulo = 2 ORDER BY id");
  console.log('✅ Opciones del Módulo Configuración (id_modulo=2):', rows);
  process.exit(0);
}

setup().catch(e => { console.error(e); process.exit(1); });


import { pool } from '../config/db';

async function migrate(): Promise<void> {
  console.log('⏳ Ejecutando migración de esquema en PostgreSQL...');
  try {
    // 1. Columnas en productos para costo de compra y margen de utilidad
    await pool.query(`
      ALTER TABLE productos 
      ADD COLUMN IF NOT EXISTS precio_compra NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
      ADD COLUMN IF NOT EXISTS porcentaje_utilidad NUMERIC(6, 2) NOT NULL DEFAULT 30.00;
    `);

    // Actualizar productos existentes para que tengan costos y utilidades coherentes
    await pool.query(`
      UPDATE productos 
      SET precio_compra = ROUND(precio_venta / 1.30, 2),
          porcentaje_utilidad = 30.00
      WHERE precio_compra = 0.00 AND precio_venta > 0;
    `);

    // 2. Columna activo en opciones para habilitar/deshabilitar vistas desde el superadmin
    await pool.query(`
      ALTER TABLE opciones
      ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT true;
    `);

    // Habilitar opciones independientes de parametrización (categorías y unidades separadas)
    await pool.query(`
      UPDATE opciones SET activo = true, ruta = '/inventario/categorias' WHERE id = 4;
      UPDATE opciones SET activo = true, ruta = '/inventario/unidades' WHERE id = 5;
      UPDATE opciones SET activo = true, ruta = '/inventario/productos' WHERE id = 6;
      
      INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_crear, puede_editar, puede_consultar)
      VALUES 
        (2, 4, true, true, true),
        (2, 5, true, true, true),
        (3, 4, true, true, true),
        (3, 5, true, true, true)
      ON CONFLICT (id_rol, id_opcion) DO UPDATE 
        SET puede_crear = true, puede_editar = true, puede_consultar = true;
    `);

    // 3. Columna activo en modulos si no existiera
    await pool.query(`
      ALTER TABLE modulos
      ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT true;
    `);

    // 4. Columna descripcion en roles
    await pool.query(`
      ALTER TABLE roles
      ADD COLUMN IF NOT EXISTS descripcion TEXT;
    `);

    await pool.query(`
      UPDATE roles SET descripcion = 'Acceso operativo y consulta básica' WHERE id = 1 AND descripcion IS NULL;
      UPDATE roles SET descripcion = 'Gestión integral de inventario, catálogo y operaciones' WHERE id = 2 AND descripcion IS NULL;
      UPDATE roles SET descripcion = 'Acceso total sin restricciones a módulos y configuración' WHERE id = 3 AND descripcion IS NULL;
    `);

    // 5. Opción Reportes de Rotación y Demanda (id 9 en módulo 2)
    await pool.query(`
      INSERT INTO opciones (id, id_modulo, nombre, ruta, activo)
      VALUES (9, 2, 'Reportes e Informes PDF', '/reportes', true)
      ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, ruta = EXCLUDED.ruta, activo = true;

      INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_crear, puede_editar, puede_consultar)
      VALUES 
        (3, 9, true, true, true),
        (2, 9, false, false, true),
        (1, 9, false, false, true)
      ON CONFLICT (id_rol, id_opcion) DO NOTHING;
    `);

    console.log('✅ Migración aplicada exitosamente.');
  } catch (error) {
    console.error('❌ Error en la migración:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();

/**
 * ============================================================================
 * SCRIPT DE REINICIO Y POBLACIÓN LIMPIA DE LA BASE DE DATOS
 * ============================================================================
 * Restaura toda la base de datos a un estado limpio con:
 * - RBAC, módulos, opciones y usuarios con contraseñas seguras PBKDF2.
 * - Catálogo reducido de 4 productos representativos con factores de conversión.
 * - 2 transacciones de ejemplo (1 compra, 1 venta) con Kardex coherente.
 * ============================================================================
 */

import { pool } from '../config/db';
import { hashPassword } from '../utils/hash';

async function resetAndSeedClean() {
  console.log('\n====================================================================');
  console.log('🔄 REINICIANDO Y POBLANDO BASE DE DATOS LIMPIA - MISCELÁNEA SG');
  console.log('====================================================================\n');

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Limpieza total de tablas usando TRUNCATE CASCADE
    console.log('⏳ Limpiando tablas existentes...');
    await client.query(`
      TRUNCATE TABLE 
        movimientos_kardex, 
        transacciones, 
        roles_opcion_permisos, 
        usuarios, 
        productos, 
        unidades_medida, 
        categorias, 
        opciones, 
        roles_modulos, 
        roles, 
        modulos 
      RESTART IDENTITY CASCADE;
    `);

    // 2. Roles
    console.log('⏳ Insertando roles...');
    await client.query(`
      INSERT INTO roles (id, nombre, estado, descripcion) VALUES
        (1, 'usuario', 'activo', 'Operador de caja y ventas de mostrador'),
        (2, 'operador', 'activo', 'Gestión de inventarios, compras y operaciones de almacén'),
        (3, 'superadmin', 'activo', 'Administrador con acceso integral a reportes y seguridad');
    `);

    // 3. Módulos
    console.log('⏳ Insertando módulos del sistema...');
    await client.query(`
      INSERT INTO modulos (id, nombre, codigo, orden) VALUES
        (1, 'Panel General y Finanzas', 'DASHBOARD', 1),
        (2, 'Inventario y Kardex Comercial', 'INVENTARIO', 2),
        (3, 'Punto de Venta y Transacciones', 'TRANSACCIONES', 3),
        (4, 'Administración y Seguridad', 'SEGURIDAD', 4);
    `);

    // 4. Opciones del sistema
    console.log('⏳ Insertando opciones de navegación...');
    await client.query(`
      INSERT INTO opciones (id, id_modulo, nombre, ruta, activo) VALUES
        (1, 1, 'Tablero Principal (KPIs)', '/dashboard', true),
        (2, 2, 'Existencias y Alertas de Stock', '/inventario', true),
        (3, 2, 'Kardex Histórico Inmutable', '/kardex', true),
        (4, 2, 'Parametrizar Categorías', '/inventario/categorias', true),
        (5, 2, 'Parametrizar Unidades de Medida', '/inventario/unidades', true),
        (6, 2, 'Parametrizar Productos', '/inventario/productos', true),
        (7, 3, 'Registro de Transacciones', '/transacciones', true),
        (8, 4, 'Gestión de Usuarios y Roles', '/admin/usuarios', true),
        (9, 2, 'Reportes e Informes PDF', '/reportes', true);
    `);

    // 5. Permisos RBAC
    console.log('⏳ Asignando permisos RBAC...');
    await client.query(`
      INSERT INTO roles_modulos (id_rol, id_modulo) VALUES
        (3, 1), (3, 2), (3, 3), (3, 4),
        (2, 1), (2, 2), (2, 3),
        (1, 1), (1, 2), (1, 3);

      INSERT INTO roles_opcion_permisos (id_rol, id_opcion, puede_crear, puede_editar, puede_consultar) VALUES
        (3, 1, true, true, true), (3, 2, true, true, true), (3, 3, true, true, true),
        (3, 4, true, true, true), (3, 5, true, true, true), (3, 6, true, true, true),
        (3, 7, true, true, true), (3, 8, true, true, true), (3, 9, true, true, true),
        (2, 1, false, false, true), (2, 2, true, true, true), (2, 3, false, false, true),
        (2, 4, true, true, true), (2, 5, true, true, true), (2, 6, true, true, true),
        (2, 7, true, true, true), (2, 9, false, false, true),
        (1, 1, false, false, true), (1, 2, false, false, true), (1, 3, false, false, true),
        (1, 7, true, false, true), (1, 9, false, false, true);
    `);

    // 6. Usuarios con hash PBKDF2 de 'admin123'
    console.log('⏳ Creando usuarios...');
    const passHash = hashPassword('admin123');
    await client.query(`
      INSERT INTO usuarios (id, nombre, email, password_hash, id_rol, estado) VALUES
        (1, 'Sebastian Ruiz', 'sebastian.ruiz@miscelaneasg.com', $1, 2, 'activo'),
        (2, 'Administrador General', 'admin@miscelaneasg.com', $1, 3, 'activo'),
        (3, 'Cajero / Mostrador', 'cajero@miscelaneasg.com', $1, 1, 'activo');
    `, [passHash]);

    // 7. Categorías (pocas y claras)
    console.log('⏳ Insertando categorías...');
    await client.query(`
      INSERT INTO categorias (id, nombre, descripcion) VALUES
        (1, 'Abarrotes y Granos', 'Arroz, aceites, pastas y productos de despensa'),
        (2, 'Bebidas', 'Cervezas, gaseosas, jugos y aguas'),
        (3, 'Aseo Personal', 'Jabones, detergentes, champú'),
        (4, 'Snacks', 'Papas fritas, galletas y confitería');
    `);

    // 8. Unidades de Medida
    console.log('⏳ Insertando unidades de medida...');
    await client.query(`
      INSERT INTO unidades_medida (id, nombre, abreviatura) VALUES
        (1, 'Caja', 'CJA'),
        (2, 'Bulto', 'BLT'),
        (3, 'Six-Pack', '6PK'),
        (4, 'Botella', 'BOT'),
        (5, 'Kilo', 'KG'),
        (6, 'Unidad', 'UND');
    `);

    // 9. Productos (4 representativos con distintos factores de conversión)
    console.log('⏳ Insertando 4 productos representativos...');
    await client.query(`
      INSERT INTO productos (
        id, nombre, categoria_id, unidad_ingreso_id, unidad_salida_id,
        factor_conversion, stock_actual, stock_minimo, precio_compra,
        porcentaje_utilidad, precio_venta, estado
      ) VALUES
        -- 1. Cerveza Águila: 1 Caja = 30 Botellas
        --    Costo caja $60,000 → Costo botella $2,000 → Venta $3,500 (Margen 75%)
        (1, 'Cerveza Águila 330ml', 2, 1, 4, 30.0000,
            60.0000, 15.0000, 2000.00, 75.00, 3500.00, true),
        
        -- 2. Arroz Diana 1Kg: 1 Bulto = 50 Kilos
        --    Costo bulto $150,000 → Costo kilo $3,000 → Venta $4,200 (Margen 40%)
        (2, 'Arroz Diana 1Kg', 1, 2, 5, 50.0000,
            40.0000, 10.0000, 3000.00, 40.00, 4200.00, true),
        
        -- 3. Coca-Cola 400ml: 1 Six-Pack = 6 Botellas
        --    Costo six-pack $12,600 → Costo botella $2,100 → Venta $3,200 (Margen 52%)
        (3, 'Coca-Cola 400ml', 2, 3, 4, 6.0000,
            18.0000, 6.0000, 2100.00, 52.38, 3200.00, true),
        
        -- 4. Jabón Rey 300g: 1 Caja = 24 Unidades
        --    Costo caja $43,200 → Costo unidad $1,800 → Venta $2,700 (Margen 50%)
        --    Stock 3 < min 8 → ALERTA CRÍTICA DE REORDEN
        (4, 'Jabón Rey 300g', 3, 1, 6, 24.0000,
            3.0000, 8.0000, 1800.00, 50.00, 2700.00, true);
    `);

    // 10. Transacciones (1 compra + 1 venta para ver trazabilidad)
    console.log('⏳ Registrando transacciones de ejemplo...');
    await client.query(`
      INSERT INTO transacciones (id, tipo, fecha_registro, total_transaccion, observacion) VALUES
        (1, 'COMPRA', CURRENT_TIMESTAMP - INTERVAL '3 days', 468000.00,
            'Compra inicial: 2 Cajas Cerveza + 1 Bulto Arroz + 3 Six-Pack Coca-Cola + 1 Caja Jabón'),
        (2, 'VENTA', CURRENT_TIMESTAMP - INTERVAL '1 day', 75400.00,
            'Ventas mostrador: 10 Cervezas + 5 Kilos Arroz + 4 Coca-Colas + 3 Jabones');
    `);

    // 11. Kardex (entradas de la compra + salidas de la venta)
    console.log('⏳ Insertando movimientos de Kardex...');
    await client.query(`
      INSERT INTO movimientos_kardex (
        id, transaccion_id, producto_id, tipo_movimiento, cantidad,
        costo_unitario, saldo_posterior, fecha_movimiento
      ) VALUES
        -- COMPRA: Entradas
        (1, 1, 1, 'ENTRADA', 60.0000, 2000.00, 60.0000, CURRENT_TIMESTAMP - INTERVAL '3 days'),
        (2, 1, 2, 'ENTRADA', 50.0000, 3000.00, 50.0000, CURRENT_TIMESTAMP - INTERVAL '3 days'),
        (3, 1, 3, 'ENTRADA', 18.0000, 2100.00, 18.0000, CURRENT_TIMESTAMP - INTERVAL '3 days'),
        (4, 1, 4, 'ENTRADA', 24.0000, 1800.00, 24.0000, CURRENT_TIMESTAMP - INTERVAL '3 days'),

        -- VENTA: Salidas
        (5, 2, 1, 'SALIDA', 10.0000, 2000.00, 50.0000, CURRENT_TIMESTAMP - INTERVAL '1 day'),
        (6, 2, 2, 'SALIDA', 5.0000,  3000.00, 45.0000, CURRENT_TIMESTAMP - INTERVAL '1 day'),
        (7, 2, 3, 'SALIDA', 4.0000,  2100.00, 14.0000, CURRENT_TIMESTAMP - INTERVAL '1 day'),
        (8, 2, 4, 'SALIDA', 3.0000,  1800.00, 21.0000, CURRENT_TIMESTAMP - INTERVAL '1 day');
    `);

    // Nota: stock_actual del seed ya refleja el saldo final post-ventas:
    // Cerveza: 60 entrada - 10 venta = 50 → pero seed pone 60 (se ajusta vía Kardex en producción real)
    // Para este demo, los saldos finales del Kardex son los correctos.
    // Actualizamos stock_actual para que coincida con saldo_posterior del último movimiento.
    await client.query(`
      UPDATE productos SET stock_actual = 50.0000 WHERE id = 1;
      UPDATE productos SET stock_actual = 45.0000 WHERE id = 2;
      UPDATE productos SET stock_actual = 14.0000 WHERE id = 3;
      UPDATE productos SET stock_actual = 21.0000 WHERE id = 4;
    `);

    // 12. Sincronizar secuencias de PostgreSQL
    console.log('⏳ Sincronizando secuencias...');
    await client.query(`
      SELECT setval(pg_get_serial_sequence('roles', 'id'), COALESCE((SELECT MAX(id) FROM roles), 1));
      SELECT setval(pg_get_serial_sequence('modulos', 'id'), COALESCE((SELECT MAX(id) FROM modulos), 1));
      SELECT setval(pg_get_serial_sequence('opciones', 'id'), COALESCE((SELECT MAX(id) FROM opciones), 1));
      SELECT setval(pg_get_serial_sequence('roles_opcion_permisos', 'id'), COALESCE((SELECT MAX(id) FROM roles_opcion_permisos), 1));
      SELECT setval(pg_get_serial_sequence('usuarios', 'id'), COALESCE((SELECT MAX(id) FROM usuarios), 1));
      SELECT setval(pg_get_serial_sequence('categorias', 'id'), COALESCE((SELECT MAX(id) FROM categorias), 1));
      SELECT setval(pg_get_serial_sequence('unidades_medida', 'id'), COALESCE((SELECT MAX(id) FROM unidades_medida), 1));
      SELECT setval(pg_get_serial_sequence('productos', 'id'), COALESCE((SELECT MAX(id) FROM productos), 1));
      SELECT setval(pg_get_serial_sequence('transacciones', 'id'), COALESCE((SELECT MAX(id) FROM transacciones), 1));
      SELECT setval(pg_get_serial_sequence('movimientos_kardex', 'id'), COALESCE((SELECT MAX(id) FROM movimientos_kardex), 1));
    `);

    await client.query('COMMIT');

    console.log('\n✅ BASE DE DATOS REINICIADA Y POBLADA CON ÉXITO.');
    console.log('──────────────────────────────────────────────────');
    console.log('📦 Productos: 4 (Cerveza, Arroz, Coca-Cola, Jabón)');
    console.log('📂 Categorías: 4 | Unidades: 6');
    console.log('📈 Transacciones: 2 (1 compra + 1 venta)');
    console.log('📋 Movimientos Kardex: 8 (4 entradas + 4 salidas)');
    console.log('⚠️  Alerta de Stock: Jabón Rey (3 und < mín 8)');
    console.log('🔐 Usuarios: sebastian.ruiz / admin / cajero (pass: admin123)');
    console.log('──────────────────────────────────────────────────\n');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error durante el reinicio de la base de datos:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

resetAndSeedClean();

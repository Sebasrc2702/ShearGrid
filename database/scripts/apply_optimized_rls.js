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

    // Tablas operativas con tenant_id:
    const tablasTenant = [
      'transacciones_caja',
      'categorias_servicio',
      'citas',
      'servicios',
      'horarios_barbero',
      'pausas_bloqueos_horario',
    ];

    for (const tabla of tablasTenant) {
      await client.query(`DROP POLICY IF EXISTS "${tabla}_tenant_isolation" ON public.${tabla};`);
      await client.query(`
        CREATE POLICY "${tabla}_tenant_isolation"
          ON public.${tabla}
          FOR ALL
          TO authenticated
          USING (
            tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
          )
          WITH CHECK (
            tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
          );
      `);
    }

    // Tabla: tenants
    await client.query(`DROP POLICY IF EXISTS "tenants_tenant_isolation" ON public.tenants;`);
    await client.query(`
      CREATE POLICY "tenants_tenant_isolation"
        ON public.tenants
        FOR SELECT
        TO authenticated
        USING (
          id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
        );
    `);

    await client.query(`DROP POLICY IF EXISTS "tenants_tenant_update" ON public.tenants;`);
    await client.query(`
      CREATE POLICY "tenants_tenant_update"
        ON public.tenants
        FOR UPDATE
        TO authenticated
        USING (
          id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
        )
        WITH CHECK (
          id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
        );
    `);

    // Tabla: usuarios
    await client.query(`DROP POLICY IF EXISTS "usuarios_tenant_isolation" ON public.usuarios;`);
    await client.query(`
      CREATE POLICY "usuarios_tenant_isolation"
        ON public.usuarios
        FOR SELECT
        TO authenticated
        USING (
          tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
          OR id = (SELECT auth.uid())
        );
    `);

    await client.query(`DROP POLICY IF EXISTS "usuarios_self_update" ON public.usuarios;`);
    await client.query(`
      CREATE POLICY "usuarios_self_update"
        ON public.usuarios
        FOR UPDATE
        TO authenticated
        USING (
          id = (SELECT auth.uid())
        )
        WITH CHECK (
          id = (SELECT auth.uid())
          AND (tenant_id IS NOT DISTINCT FROM (((SELECT auth.jwt()) ->> 'tenant_id')::uuid))
        );
    `);

    // Tablas de catálogo RBAC
    const tablasCatalogo = [
      'modulos',
      'opciones',
      'roles',
      'roles_modulos',
      'roles_opcion',
      'roles_opcion_permisos',
    ];

    for (const tabla of tablasCatalogo) {
      await client.query(`DROP POLICY IF EXISTS "${tabla}_authenticated_read" ON public.${tabla};`);
      await client.query(`
        CREATE POLICY "${tabla}_authenticated_read"
          ON public.${tabla}
          FOR SELECT
          TO authenticated
          USING ((SELECT auth.uid()) IS NOT NULL);
      `);
    }

    await client.query('COMMIT');
    console.log('✅ Políticas RLS optimizadas con ((SELECT auth.jwt()) ->> ... ) y (SELECT auth.uid()).');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error aplicando políticas RLS:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run();

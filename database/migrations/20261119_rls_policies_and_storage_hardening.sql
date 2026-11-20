-- ==============================================================================
-- MIGRACIÓN INTEGRAL DE SEGURIDAD RLS Y ENDURECIMIENTO DE STORAGE (SHEARGRID)
-- ==============================================================================
-- 1. Asegura ENABLE ROW LEVEL SECURITY en public.transacciones_caja y todas las
--    tablas del esquema public.
-- 2. Define políticas de aislamiento estricto por tenant_id para las tablas
--    operativas usando scalar subqueries ((SELECT ...)) para garantizar evaluación
--    única por consulta (InitPlan) y eliminar alertas "Auth RLS Initialization Plan"
--    y "RLS Enabled No Policy".
-- 3. Elimina la política pública de listado `barberflow_public_select` en
--    storage.objects (el bucket `barberflow-public` ya es `public = true`, por lo
--    que las URLs públicas de imágenes funcionan directamente sin permitir que
--    terceros listen todos los archivos del bucket).
-- ==============================================================================

-- ==============================================================================
-- PARTE 1: HABILITAR RLS EN TODAS LAS TABLAS DEL ESQUEMA PUBLIC
-- ==============================================================================
ALTER TABLE IF EXISTS public.transacciones_caja ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.categorias_servicio ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.citas ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.servicios ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.horarios_barbero ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.pausas_bloqueos_horario ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.modulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.opciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.roles_modulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.roles_opcion ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.roles_opcion_permisos ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- PARTE 2: POLÍTICAS DE AISLAMIENTO MULTI-TENANT (TABLAS OPERATIVAS)
-- ==============================================================================

-- 2.1 Tabla: public.transacciones_caja
DROP POLICY IF EXISTS "transacciones_caja_tenant_isolation" ON public.transacciones_caja;
CREATE POLICY "transacciones_caja_tenant_isolation"
  ON public.transacciones_caja
  FOR ALL
  TO authenticated
  USING (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  )
  WITH CHECK (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  );

-- 2.2 Tabla: public.categorias_servicio
DROP POLICY IF EXISTS "categorias_servicio_lectura_publica" ON public.categorias_servicio;
DROP POLICY IF EXISTS "Permitir lectura publica de categorias_servicio" ON public.categorias_servicio;
DROP POLICY IF EXISTS "Permitir gestion completa a usuarios autenticados" ON public.categorias_servicio;
DROP POLICY IF EXISTS "categorias_servicio_tenant_isolation" ON public.categorias_servicio;
CREATE POLICY "categorias_servicio_tenant_isolation"
  ON public.categorias_servicio
  FOR ALL
  TO authenticated
  USING (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  )
  WITH CHECK (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  );

-- 2.3 Tabla: public.citas
DROP POLICY IF EXISTS "citas_tenant_isolation" ON public.citas;
CREATE POLICY "citas_tenant_isolation"
  ON public.citas
  FOR ALL
  TO authenticated
  USING (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  )
  WITH CHECK (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  );

-- 2.4 Tabla: public.servicios
DROP POLICY IF EXISTS "servicios_tenant_isolation" ON public.servicios;
CREATE POLICY "servicios_tenant_isolation"
  ON public.servicios
  FOR ALL
  TO authenticated
  USING (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  )
  WITH CHECK (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  );

-- 2.5 Tabla: public.horarios_barbero
DROP POLICY IF EXISTS "horarios_barbero_tenant_isolation" ON public.horarios_barbero;
CREATE POLICY "horarios_barbero_tenant_isolation"
  ON public.horarios_barbero
  FOR ALL
  TO authenticated
  USING (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  )
  WITH CHECK (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  );

-- 2.6 Tabla: public.pausas_bloqueos_horario
DROP POLICY IF EXISTS "pausas_bloqueos_horario_tenant_isolation" ON public.pausas_bloqueos_horario;
CREATE POLICY "pausas_bloqueos_horario_tenant_isolation"
  ON public.pausas_bloqueos_horario
  FOR ALL
  TO authenticated
  USING (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  )
  WITH CHECK (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  );

-- 2.7 Tabla: public.tenants (Cada usuario autenticado solo ve/actualiza su propio tenant)
DROP POLICY IF EXISTS "tenants_tenant_isolation" ON public.tenants;
CREATE POLICY "tenants_tenant_isolation"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (
    id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
  );

DROP POLICY IF EXISTS "tenants_tenant_update" ON public.tenants;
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

-- 2.8 Tabla: public.usuarios (Aislamiento por tenant_id o propio usuario autenticado)
DROP POLICY IF EXISTS "usuarios_tenant_isolation" ON public.usuarios;
CREATE POLICY "usuarios_tenant_isolation"
  ON public.usuarios
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = (((SELECT auth.jwt()) ->> 'tenant_id')::uuid)
    OR id = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "usuarios_self_update" ON public.usuarios;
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

-- ==============================================================================
-- PARTE 3: POLÍTICAS DE CATÁLOGO RBAC (SOLO LECTURA PARA AUTHENTICATED)
-- ==============================================================================

DROP POLICY IF EXISTS "modulos_authenticated_read" ON public.modulos;
CREATE POLICY "modulos_authenticated_read"
  ON public.modulos
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "opciones_authenticated_read" ON public.opciones;
CREATE POLICY "opciones_authenticated_read"
  ON public.opciones
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "roles_authenticated_read" ON public.roles;
CREATE POLICY "roles_authenticated_read"
  ON public.roles
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "roles_modulos_authenticated_read" ON public.roles_modulos;
CREATE POLICY "roles_modulos_authenticated_read"
  ON public.roles_modulos
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "roles_opcion_authenticated_read" ON public.roles_opcion;
CREATE POLICY "roles_opcion_authenticated_read"
  ON public.roles_opcion
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "roles_opcion_permisos_authenticated_read" ON public.roles_opcion_permisos;
CREATE POLICY "roles_opcion_permisos_authenticated_read"
  ON public.roles_opcion_permisos
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL);

-- ==============================================================================
-- PARTE 4: STORAGE BUCKET - EVITAR LISTADO PÚBLICO INNECESARIO DE OBJETOS
-- ==============================================================================
-- El bucket `barberflow-public` tiene `public = true` en `storage.buckets`, por lo
-- cual las descargas mediante URL pública (`/storage/v1/object/public/...`) siguen
-- funcionando sin necesidad de una política SELECT abierta en `storage.objects`.
-- Al eliminar `barberflow_public_select`, se impide que clientes no autorizados
-- ejecuten `.list()` para enumerar todos los archivos del bucket.
DROP POLICY IF EXISTS "barberflow_public_select" ON storage.objects;

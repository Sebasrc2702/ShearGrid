-- ==============================================================================
-- MIGRACIÓN: Habilitar Row Level Security (RLS) en public.categorias_servicio
-- Optimizada con InitPlan ((select auth.jwt())) y aislamiento estricto por tenant_id
-- ==============================================================================

-- 1. Habilitar la seguridad a nivel de fila (RLS)
ALTER TABLE public.categorias_servicio ENABLE ROW LEVEL SECURITY;

-- 2. Limpiar políticas anteriores para evitar duplicados o huecos entre tenants
DROP POLICY IF EXISTS "categorias_servicio_lectura_publica" ON public.categorias_servicio;
DROP POLICY IF EXISTS "categorias_servicio_tenant_isolation" ON public.categorias_servicio;
DROP POLICY IF EXISTS "Permitir lectura publica de categorias_servicio" ON public.categorias_servicio;
DROP POLICY IF EXISTS "Permitir gestion completa a usuarios autenticados" ON public.categorias_servicio;

-- 3. Política de aislamiento estricto por Tenant (optimizada con scalar subquery InitPlan)
-- Nota: El backend Node.js/TypeScript opera con el rol de servidor (rolbypassrls = true),
-- por lo que las consultas del catálogo público y del panel siguen funcionando sin fricción,
-- mientras que cualquier acceso directo por PostgREST queda restringido al tenant del JWT.
CREATE POLICY "categorias_servicio_tenant_isolation"
  ON public.categorias_servicio
  FOR ALL
  TO authenticated
  USING (
    tenant_id = (SELECT (auth.jwt() ->> 'tenant_id')::uuid)
  )
  WITH CHECK (
    tenant_id = (SELECT (auth.jwt() ->> 'tenant_id')::uuid)
  );

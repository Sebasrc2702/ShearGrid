-- ==============================================================================
-- SOLUCIÓN CRÍTICA: Habilitar Row Level Security (RLS) en public.categorias_servicio
-- Resuelve la alerta del Security Advisor de Supabase:
-- "RLS Discapacitado en público: La tabla public.categorias_servicio es pública,
--  pero la seguridad a nivel de fila (RLS) no está habilitada."
-- ==============================================================================

-- 1. Habilitar la seguridad a nivel de fila (RLS)
ALTER TABLE public.categorias_servicio ENABLE ROW LEVEL SECURITY;

-- 2. Limpiar políticas existentes para evitar duplicados
DROP POLICY IF EXISTS "categorias_servicio_lectura_publica" ON public.categorias_servicio;
DROP POLICY IF EXISTS "categorias_servicio_tenant_isolation" ON public.categorias_servicio;
DROP POLICY IF EXISTS "Permitir lectura publica de categorias_servicio" ON public.categorias_servicio;
DROP POLICY IF EXISTS "Permitir gestion completa a usuarios autenticados" ON public.categorias_servicio;

-- 3. POLÍTICA DE LECTURA PÚBLICA (SELECT para anon y authenticated)
-- Permite que los clientes no autenticados puedan ver las categorías en el catálogo público
CREATE POLICY "Permitir lectura publica de categorias_servicio"
  ON public.categorias_servicio
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 4. POLÍTICA DE GESTIÓN ADMINISTRATIVA (INSERT, UPDATE, DELETE para authenticated)
-- Permite a los administradores de la barbería gestionar las categorías de su tenant
CREATE POLICY "Permitir gestion completa a usuarios autenticados"
  ON public.categorias_servicio
  FOR ALL
  TO authenticated
  USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    OR current_setting('app.current_user_role', true) IN ('ADMIN', 'OWNER', 'SUPERADMIN')
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    OR current_setting('app.current_user_role', true) IN ('ADMIN', 'OWNER', 'SUPERADMIN')
  );

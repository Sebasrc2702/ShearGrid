-- ==============================================================================
-- MIGRACIÓN: Habilitar Row Level Security (RLS) en public.categorias_servicio
-- Resuelve la alerta crítica del Security Advisor de Supabase
-- ==============================================================================

ALTER TABLE public.categorias_servicio ENABLE ROW LEVEL SECURITY;

-- Política de aislamiento por tenant para lecturas/escrituras autenticadas
DROP POLICY IF EXISTS categorias_servicio_tenant_isolation ON public.categorias_servicio;

CREATE POLICY categorias_servicio_tenant_isolation
  ON public.categorias_servicio
  FOR ALL
  TO authenticated
  USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    OR current_setting('app.current_user_role', true) = 'SUPERADMIN'
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    OR current_setting('app.current_user_role', true) = 'SUPERADMIN'
  );


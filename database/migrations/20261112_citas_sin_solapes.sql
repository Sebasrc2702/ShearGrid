-- ==============================================================================
-- MIGRACIÓN: Impedir citas superpuestas para un mismo barbero
-- ==============================================================================
-- Cómo ejecutarla: Supabase > SQL Editor > pegar este archivo completo > Run.
-- Se puede ejecutar varias veces sin problema.
--
-- Qué hace: la base de datos rechaza (error 23P01) cualquier cita o bloqueo que se cruce con
-- otra cita activa del mismo barbero el mismo día. El backend ya revisa los solapes antes de
-- guardar; esta restricción es la garantía final si dos peticiones llegan a la vez.
-- Las citas CANCELADA o EXPIRADA no ocupan agenda.
-- ==============================================================================

-- 1. Revisar que no existan solapes previos.
--    Si este bloque falla, la migración se detiene SIN cambiar nada y el mensaje indica cuántos
--    hay. Para verlos, ejecuta solo la consulta SELECT de abajo (copiándola aparte) y cancela o
--    corrige esas citas desde el panel antes de volver a ejecutar el archivo.
--
--    SELECT a.id AS cita_a, b.id AS cita_b, a.barbero_id, a.fecha,
--           a.hora_inicio AS inicio_a, a.hora_fin AS fin_a,
--           b.hora_inicio AS inicio_b, b.hora_fin AS fin_b, a.estado AS estado_a, b.estado AS estado_b
--    FROM public.citas a
--    JOIN public.citas b
--      ON a.barbero_id = b.barbero_id AND a.fecha = b.fecha AND a.id < b.id
--     AND a.hora_inicio < b.hora_fin AND b.hora_inicio < a.hora_fin
--    WHERE UPPER(a.estado) NOT IN ('CANCELADA', 'EXPIRADA')
--      AND UPPER(b.estado) NOT IN ('CANCELADA', 'EXPIRADA')
--    ORDER BY a.fecha, a.barbero_id, a.hora_inicio;
DO $$
DECLARE
  solapes INTEGER;
BEGIN
  SELECT COUNT(*) INTO solapes
  FROM public.citas a
  JOIN public.citas b
    ON a.barbero_id = b.barbero_id AND a.fecha = b.fecha AND a.id < b.id
   AND a.hora_inicio < b.hora_fin AND b.hora_inicio < a.hora_fin
  WHERE UPPER(a.estado) NOT IN ('CANCELADA', 'EXPIRADA')
    AND UPPER(b.estado) NOT IN ('CANCELADA', 'EXPIRADA');

  IF solapes > 0 THEN
    RAISE EXCEPTION 'Hay % pares de citas superpuestas. Revísalas con la consulta del paso 1 y vuelve a ejecutar.', solapes;
  END IF;
END $$;

-- 2. Extensión necesaria para combinar "mismo barbero" (=) con "horarios que se cruzan" (&&)
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- 3. Restricción de exclusión
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'excl_citas_sin_solape'
  ) THEN
    ALTER TABLE public.citas
      ADD CONSTRAINT excl_citas_sin_solape
      EXCLUDE USING gist (
        barbero_id WITH =,
        tsrange(fecha + hora_inicio, fecha + hora_fin, '[)') WITH &&
      )
      WHERE (UPPER(estado) NOT IN ('CANCELADA', 'EXPIRADA'));
  END IF;
END $$;

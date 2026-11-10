-- ==============================================================================
-- MIGRACIÓN: Credenciales OAuth2 de Google Calendar por Barbero / Usuario
-- ==============================================================================

ALTER TABLE public.usuarios
  ADD COLUMN IF NOT EXISTS google_refresh_token TEXT NULL,
  ADD COLUMN IF NOT EXISTS google_calendar_connected BOOLEAN NOT NULL DEFAULT FALSE;


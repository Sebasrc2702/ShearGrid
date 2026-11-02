-- ==============================================================================
-- BARBERFLOW: ESQUEMA DE BASE DE DATOS MULTI-TENANT CON RBAC JERÁRQUICO
-- (Roles, Módulos, Opciones, Permisos, Tenants, Barberos, Servicios y Citas)
-- ==============================================================================

-- 1. EXTENSIONES
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. TIPOS ENUMERADOS
DO $$ BEGIN
    CREATE TYPE public.estado_cuenta_enum AS ENUM ('ACTIVO', 'PAUSADO', 'SUSPENDIDO');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE public.tipo_evento_agenda_enum AS ENUM ('CITA_CLIENTE', 'BLOQUEO_MANUAL');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. TABLA: TENANTS (Barberías / Marcas)
CREATE TABLE IF NOT EXISTS public.tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre_comercial VARCHAR(150) NOT NULL,
    slug_url VARCHAR(100) NOT NULL,
    estado_cuenta public.estado_cuenta_enum DEFAULT 'ACTIVO' NOT NULL,
    logo_url TEXT,
    banner_url TEXT,
    direccion VARCHAR(255),
    telefono VARCHAR(30),
    created_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT chk_tenants_nombre_no_vacio CHECK (char_length(btrim(nombre_comercial)) > 0),
    CONSTRAINT chk_tenants_slug_formato CHECK (slug_url ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
    CONSTRAINT chk_tenants_telefono_formato CHECK (telefono IS NULL OR telefono ~ '^[0-9+() -]{7,30}$')
);

-- ==============================================================================
-- SISTEMA DE CONTROL DE ACCESO BASADO EN ROLES (RBAC RELACIONAL)
-- ==============================================================================

-- 4. TABLA: ROLES
CREATE TABLE IF NOT EXISTS public.roles (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
    descripcion TEXT,
    created_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL
);

-- 5. TABLA: MODULOS (Módulos principales del sistema)
CREATE TABLE IF NOT EXISTS public.modulos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    codigo VARCHAR(50) NOT NULL UNIQUE,
    orden INTEGER NOT NULL DEFAULT 1,
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

-- 6. TABLA: OPCIONES (Pantallas y rutas dentro de cada módulo)
CREATE TABLE IF NOT EXISTS public.opciones (
    id SERIAL PRIMARY KEY,
    id_modulo INTEGER NOT NULL REFERENCES public.modulos(id) ON DELETE CASCADE,
    nombre VARCHAR(100) NOT NULL,
    ruta VARCHAR(100) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

-- 7. TABLA INTERMEDIA: ROLES_MODULOS
CREATE TABLE IF NOT EXISTS public.roles_modulos (
    id_rol INTEGER NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    id_modulo INTEGER NOT NULL REFERENCES public.modulos(id) ON DELETE CASCADE,
    PRIMARY KEY (id_rol, id_modulo)
);

-- 8. TABLA INTERMEDIA: ROLES_OPCION
CREATE TABLE IF NOT EXISTS public.roles_opcion (
    id_rol INTEGER NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    id_opcion INTEGER NOT NULL REFERENCES public.opciones(id) ON DELETE CASCADE,
    PRIMARY KEY (id_rol, id_opcion)
);

-- 9. TABLA: ROLES_OPCION_PERMISOS (Permisos granulares por opción)
CREATE TABLE IF NOT EXISTS public.roles_opcion_permisos (
    id SERIAL PRIMARY KEY,
    id_rol INTEGER NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    id_opcion INTEGER NOT NULL REFERENCES public.opciones(id) ON DELETE CASCADE,
    puede_crear BOOLEAN NOT NULL DEFAULT FALSE,
    puede_editar BOOLEAN NOT NULL DEFAULT FALSE,
    puede_consultar BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_roles_opcion_permisos UNIQUE (id_rol, id_opcion)
);

-- ==============================================================================
-- USUARIOS Y OPERACIÓN DE BARBERÍA
-- ==============================================================================

-- 10. TABLA: USUARIOS (Superadmin, Dueños, Barberos)
CREATE TABLE IF NOT EXISTS public.usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID,
    id_rol INTEGER NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
    nombre_completo VARCHAR(150) NOT NULL,
    correo VARCHAR(254) NOT NULL,
    contrasena_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(50) NOT NULL DEFAULT 'BARBER',
    estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
    foto_url TEXT,
    created_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT fk_usuarios_tenant FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE RESTRICT,
    CONSTRAINT uq_usuarios_id_tenant UNIQUE (id, tenant_id),
    CONSTRAINT chk_usuarios_correo_normalizado CHECK (correo = lower(btrim(correo))),
    CONSTRAINT chk_usuarios_correo_formato CHECK (correo ~* '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
    CONSTRAINT chk_usuarios_nombre_no_vacio CHECK (char_length(btrim(nombre_completo)) > 0)
);

-- 11. TABLA: HORARIOS_BARBERO (Jornada semanal de cada profesional)
CREATE TABLE IF NOT EXISTS public.horarios_barbero (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    usuario_id UUID NOT NULL,
    dia_semana SMALLINT NOT NULL,
    hora_inicio TIME(0) NOT NULL,
    hora_fin TIME(0) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT fk_horarios_tenant FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE RESTRICT,
    CONSTRAINT fk_horarios_usuario_tenant FOREIGN KEY (usuario_id, tenant_id) REFERENCES public.usuarios(id, tenant_id) ON DELETE RESTRICT,
    CONSTRAINT chk_horarios_dia_semana CHECK (dia_semana BETWEEN 0 AND 6),
    CONSTRAINT chk_horarios_rango CHECK (hora_inicio < hora_fin)
);

-- 12. TABLA: SERVICIOS (Catálogo de cortes, barba y tratamientos)
CREATE TABLE IF NOT EXISTS public.servicios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    categoria VARCHAR(50) DEFAULT 'Cortes',
    duracion_minutos INTEGER NOT NULL,
    precio_referencial NUMERIC(10, 2) NOT NULL,
    descripcion TEXT,
    icono_estilo VARCHAR(30) DEFAULT 'CORTE',
    popular BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT fk_servicios_tenant FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE RESTRICT,
    CONSTRAINT chk_servicios_nombre_no_vacio CHECK (char_length(btrim(nombre)) > 0),
    CONSTRAINT chk_servicios_duracion CHECK (duracion_minutos > 0 AND duracion_minutos <= 1440),
    CONSTRAINT chk_servicios_precio CHECK (precio_referencial >= 0)
);

-- 13. TABLA: CITAS (Reservas y turnos de agenda simplificados)
CREATE TABLE IF NOT EXISTS public.citas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    barbero_id UUID NOT NULL,
    servicio_id UUID,
    fecha DATE NOT NULL,
    hora_inicio TIME(0) NOT NULL,
    hora_fin TIME(0) NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA', -- 'CONFIRMADA', 'NO_CONFIRMADA', 'CANCELADA', 'BLOQUEO'
    cliente_nombre VARCHAR(150),
    cliente_telefono VARCHAR(30),
    cliente_correo VARCHAR(254),
    token_cancelacion UUID DEFAULT gen_random_uuid(),
    google_event_id TEXT,
    recordatorio_enviado BOOLEAN DEFAULT FALSE NOT NULL,
    notas TEXT,
    created_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT fk_citas_tenant FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_citas_barbero FOREIGN KEY (barbero_id) REFERENCES public.usuarios(id) ON DELETE CASCADE,
    CONSTRAINT fk_citas_servicio FOREIGN KEY (servicio_id) REFERENCES public.servicios(id) ON DELETE SET NULL,
    CONSTRAINT chk_citas_rango CHECK (hora_inicio < hora_fin)
);

-- ==============================================================================
-- ÍNDICES DE RENDIMIENTO Y UNICIDAD
-- ==============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS uq_tenants_slug_url ON public.tenants USING btree (slug_url);
CREATE INDEX IF NOT EXISTS idx_tenants_estado_cuenta ON public.tenants USING btree (estado_cuenta);

CREATE UNIQUE INDEX IF NOT EXISTS uq_usuarios_correo ON public.usuarios USING btree (correo);
CREATE INDEX IF NOT EXISTS idx_usuarios_tenant_rol ON public.usuarios USING btree (tenant_id, id_rol);

CREATE UNIQUE INDEX IF NOT EXISTS uq_horarios_usuario_dia_inicio ON public.horarios_barbero USING btree (tenant_id, usuario_id, dia_semana, hora_inicio);
CREATE INDEX IF NOT EXISTS idx_horarios_barbero_disponibilidad ON public.horarios_barbero USING btree (tenant_id, usuario_id, dia_semana);

CREATE UNIQUE INDEX IF NOT EXISTS uq_servicios_tenant_nombre ON public.servicios USING btree (tenant_id, nombre);

CREATE UNIQUE INDEX IF NOT EXISTS uq_citas_token_cancelacion ON public.citas USING btree (token_cancelacion);
CREATE INDEX IF NOT EXISTS idx_citas_agenda_barbero ON public.citas USING btree (tenant_id, barbero_id, fecha, hora_inicio, hora_fin);
CREATE INDEX IF NOT EXISTS idx_citas_agenda_diaria ON public.citas USING btree (tenant_id, fecha, hora_inicio);

-- ==============================================================================
-- CARGA INICIAL POR DEFECTO DEL RBAC (ROLES, MÓDULOS, OPCIONES Y PERMISOS)
-- ==============================================================================

-- 1. Roles Base (Soporta ADMIN / OWNER indistintamente)
INSERT INTO public.roles (id, nombre, estado, descripcion) VALUES
    (1, 'SUPERADMIN', 'ACTIVO', 'Administrador global de la plataforma SaaS'),
    (2, 'ADMIN', 'ACTIVO', 'Dueño y administrador de la barbería / sucursal'),
    (3, 'BARBER', 'ACTIVO', 'Barbero profesional operativo')
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    descripcion = EXCLUDED.descripcion;

SELECT setval('public.roles_id_seq', (SELECT MAX(id) FROM public.roles));

-- 2. Módulos Base
INSERT INTO public.modulos (id, nombre, codigo, orden, activo) VALUES
    (1, 'Plataforma Global', 'MOD_ADMIN', 1, TRUE),
    (2, 'Gestión de Barbería', 'MOD_NEGOCIO', 2, TRUE),
    (3, 'Catálogo de Servicios', 'MOD_SERVICIOS', 3, TRUE),
    (4, 'Agenda y Citas', 'MOD_AGENDA', 4, TRUE)
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    codigo = EXCLUDED.codigo,
    orden = EXCLUDED.orden;

SELECT setval('public.modulos_id_seq', (SELECT MAX(id) FROM public.modulos));

-- 3. Opciones de Navegación / Rutas
INSERT INTO public.opciones (id, id_modulo, nombre, ruta, activo) VALUES
    (1, 1, 'Tablero Superadmin', '/dashboard/admin', TRUE),
    (2, 2, 'Configuración de Barbería', '/dashboard/negocio', TRUE),
    (3, 3, 'Parametrización de Servicios', '/dashboard/servicios', TRUE),
    (4, 4, 'Agenda Operativa', '/dashboard/agenda', TRUE)
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    ruta = EXCLUDED.ruta;

SELECT setval('public.opciones_id_seq', (SELECT MAX(id) FROM public.opciones));

-- 4. Asignación Roles -> Módulos
INSERT INTO public.roles_modulos (id_rol, id_modulo) VALUES
    -- SUPERADMIN tiene acceso a todos los módulos
    (1, 1), (1, 2), (1, 3), (1, 4),
    -- OWNER tiene acceso a Negocio, Servicios y Agenda
    (2, 2), (2, 3), (2, 4),
    -- BARBER únicamente tiene acceso a Agenda
    (3, 4)
ON CONFLICT DO NOTHING;

-- 5. Asignación Roles -> Opciones
INSERT INTO public.roles_opcion (id_rol, id_opcion) VALUES
    -- SUPERADMIN
    (1, 1), (1, 2), (1, 3), (1, 4),
    -- OWNER
    (2, 2), (2, 3), (2, 4),
    -- BARBER
    (3, 4)
ON CONFLICT DO NOTHING;

-- 6. Matriz de Permisos (Crear, Editar, Consultar)
INSERT INTO public.roles_opcion_permisos (id_rol, id_opcion, puede_crear, puede_editar, puede_consultar) VALUES
    -- SUPERADMIN
    (1, 1, TRUE, TRUE, TRUE),
    (1, 2, TRUE, TRUE, TRUE),
    (1, 3, TRUE, TRUE, TRUE),
    (1, 4, TRUE, TRUE, TRUE),
    -- OWNER
    (2, 2, FALSE, TRUE, TRUE),
    (2, 3, TRUE, TRUE, TRUE),
    (2, 4, TRUE, TRUE, TRUE),
    -- BARBER
    (3, 4, TRUE, TRUE, TRUE)
ON CONFLICT (id_rol, id_opcion) DO UPDATE SET
    puede_crear = EXCLUDED.puede_crear,
    puede_editar = EXCLUDED.puede_editar,
    puede_consultar = EXCLUDED.puede_consultar;

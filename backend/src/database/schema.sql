-- ==============================================================================
-- SHEARGRID: ESQUEMA DE BASE DE DATOS MULTI-TENANT CON RBAC JERÁRQUICO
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
    puede_eliminar BOOLEAN NOT NULL DEFAULT FALSE,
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
    telefono VARCHAR(30),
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
    estado VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA',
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

-- 14. TABLA: TRANSACCIONES_CAJA (Flujo de caja y registro de cobros por negocio)
CREATE TABLE IF NOT EXISTS public.transacciones_caja (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    cita_id UUID REFERENCES public.citas(id) ON DELETE SET NULL,
    barbero_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
    servicio_id UUID REFERENCES public.servicios(id) ON DELETE SET NULL,
    cliente_nombre VARCHAR(150) NOT NULL,
    monto_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
    metodo_pago VARCHAR(40) NOT NULL DEFAULT 'EFECTIVO',
    esquema_comision VARCHAR(40) NOT NULL DEFAULT 'PORCENTAJE',
    porcentaje_barbero NUMERIC(5, 2) NOT NULL DEFAULT 60.00,
    monto_barbero NUMERIC(12, 2) NOT NULL DEFAULT 0,
    monto_negocio NUMERIC(12, 2) NOT NULL DEFAULT 0,
    estado VARCHAR(30) NOT NULL DEFAULT 'COMPLETADO',
    notas TEXT,
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL
);

ALTER TABLE public.transacciones_caja ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- BARBERFLOW: SEED INICIAL DE RBAC, ROLES, MÓDULOS Y USUARIO SUPERADMIN
-- ==============================================================================

-- 1. EXTENSIONES E INTEGRIDAD
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. ROLES BÁSICOS DEL SISTEMA
INSERT INTO public.roles (id, nombre, estado, descripcion) VALUES
    (1, 'SUPERADMIN', 'ACTIVO', 'Administrador global de la plataforma SaaS BarberFlow'),
    (2, 'OWNER', 'ACTIVO', 'Dueño y administrador general de la barbería / sucursal'),
    (3, 'BARBER', 'ACTIVO', 'Profesional barbero operativo y de atención')
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    estado = EXCLUDED.estado,
    descripcion = EXCLUDED.descripcion;

-- 3. MÓDULOS PRINCIPALES DEL SISTEMA
INSERT INTO public.modulos (id, nombre, codigo, orden, activo) VALUES
    (1, 'Plataforma Global', 'MOD_ADMIN', 1, TRUE),
    (2, 'Gestión de Barbería', 'MOD_NEGOCIO', 2, TRUE),
    (3, 'Catálogo de Servicios', 'MOD_SERVICIOS', 3, TRUE),
    (4, 'Agenda y Citas', 'MOD_AGENDA', 4, TRUE)
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    codigo = EXCLUDED.codigo,
    orden = EXCLUDED.orden,
    activo = EXCLUDED.activo;

-- 4. OPCIONES DE NAVEGACIÓN Y RUTAS
INSERT INTO public.opciones (id, id_modulo, nombre, ruta, activo) VALUES
    (1, 1, 'Tablero Superadmin', '/dashboard/admin', TRUE),
    (2, 2, 'Configuración de Barbería', '/dashboard/negocio', TRUE),
    (3, 3, 'Parametrización de Servicios', '/dashboard/servicios', TRUE),
    (4, 4, 'Agenda Operativa', '/dashboard/agenda', TRUE)
ON CONFLICT (id) DO UPDATE SET
    id_modulo = EXCLUDED.id_modulo,
    nombre = EXCLUDED.nombre,
    ruta = EXCLUDED.ruta,
    activo = EXCLUDED.activo;

-- 5. ASIGNACIÓN ROLES -> MÓDULOS
INSERT INTO public.roles_modulos (id_rol, id_modulo) VALUES
    (1, 1), (1, 2), (1, 3), (1, 4),
    (2, 2), (2, 3), (2, 4),
    (3, 4)
ON CONFLICT DO NOTHING;

-- 6. ASIGNACIÓN ROLES -> OPCIONES
INSERT INTO public.roles_opcion (id_rol, id_opcion) VALUES
    (1, 1), (1, 2), (1, 3), (1, 4),
    (2, 2), (2, 3), (2, 4),
    (3, 4)
ON CONFLICT DO NOTHING;

-- 7. MATRIZ DE PERMISOS GRANULARES (Crear, Editar, Consultar, Eliminar)
INSERT INTO public.roles_opcion_permisos (id_rol, id_opcion, puede_crear, puede_editar, puede_consultar, puede_eliminar) VALUES
    -- SUPERADMIN: Control total absoluto
    (1, 1, TRUE, TRUE, TRUE, TRUE),
    (1, 2, TRUE, TRUE, TRUE, TRUE),
    (1, 3, TRUE, TRUE, TRUE, TRUE),
    (1, 4, TRUE, TRUE, TRUE, TRUE),
    -- OWNER: Gestiona Negocio, Servicios y Citas
    (2, 2, FALSE, TRUE, TRUE, FALSE),
    (2, 3, TRUE, TRUE, TRUE, TRUE),
    (2, 4, TRUE, TRUE, TRUE, TRUE),
    -- BARBER: Gestiona citas en Agenda Operativa
    (3, 4, TRUE, TRUE, TRUE, FALSE)
ON CONFLICT (id_rol, id_opcion) DO UPDATE SET
    puede_crear = EXCLUDED.puede_crear,
    puede_editar = EXCLUDED.puede_editar,
    puede_consultar = EXCLUDED.puede_consultar,
    puede_eliminar = EXCLUDED.puede_eliminar;

-- 8. TENANT DEMO INICIAL
INSERT INTO public.tenants (
    id,
    nombre_comercial,
    slug_url,
    estado_cuenta,
    direccion,
    telefono
) VALUES (
    'eee4f627-e6f0-4dd2-b503-602700e35d82',
    'BarberFlow Studio (Demo Principal)',
    'barberia-demo',
    'ACTIVO',
    'Cra. 15 #82-34, El Virrey, Bogotá',
    '+57 300 123 4567'
)
ON CONFLICT (id) DO UPDATE SET
    nombre_comercial = EXCLUDED.nombre_comercial,
    slug_url = EXCLUDED.slug_url,
    estado_cuenta = EXCLUDED.estado_cuenta,
    direccion = EXCLUDED.direccion,
    telefono = EXCLUDED.telefono;

-- 9. USUARIOS INICIALES (Contraseña por defecto: Admin123*)
-- Hash bcrypt generado: $2b$10$dyALMiEBnTxm4ofTNw2/kOkdcC0EJaP7P.f8VZvHPbwbKqg6wKD7u

-- 9.1 SUPERADMIN (tenant_id = NULL)
INSERT INTO public.usuarios (
    id,
    tenant_id,
    id_rol,
    nombre_completo,
    correo,
    contrasena_hash,
    rol,
    estado,
    foto_url
) VALUES (
    '7e5f8df9-8b5e-4044-81c2-f27ba1113e46',
    NULL,
    1,
    'Super Administrador BarberFlow',
    'superadmin@barberflow.com',
    '$2b$10$dyALMiEBnTxm4ofTNw2/kOkdcC0EJaP7P.f8VZvHPbwbKqg6wKD7u',
    'SUPERADMIN',
    'ACTIVO',
    'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&auto=format&fit=crop&q=80'
)
ON CONFLICT (id) DO UPDATE SET
    nombre_completo = EXCLUDED.nombre_completo,
    correo = EXCLUDED.correo,
    contrasena_hash = EXCLUDED.contrasena_hash,
    id_rol = EXCLUDED.id_rol,
    rol = EXCLUDED.rol,
    estado = EXCLUDED.estado,
    tenant_id = NULL;

-- 9.2 OWNER (Asociado al Tenant Demo)
INSERT INTO public.usuarios (
    id,
    tenant_id,
    id_rol,
    nombre_completo,
    correo,
    contrasena_hash,
    rol,
    estado,
    foto_url
) VALUES (
    'a4b32873-5348-4996-806e-946065e659b2',
    'eee4f627-e6f0-4dd2-b503-602700e35d82',
    2,
    'Carlos Dueño Demo',
    'dueno@barberia.com',
    '$2b$10$dyALMiEBnTxm4ofTNw2/kOkdcC0EJaP7P.f8VZvHPbwbKqg6wKD7u',
    'OWNER',
    'ACTIVO',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80'
)
ON CONFLICT (id) DO UPDATE SET
    nombre_completo = EXCLUDED.nombre_completo,
    correo = EXCLUDED.correo,
    contrasena_hash = EXCLUDED.contrasena_hash,
    id_rol = EXCLUDED.id_rol,
    rol = EXCLUDED.rol,
    estado = EXCLUDED.estado,
    tenant_id = EXCLUDED.tenant_id;

-- 9.3 BARBER (Asociado al Tenant Demo)
INSERT INTO public.usuarios (
    id,
    tenant_id,
    id_rol,
    nombre_completo,
    correo,
    contrasena_hash,
    rol,
    estado,
    foto_url
) VALUES (
    '080f22d3-7e86-4c0c-911f-39b631be2b85',
    'eee4f627-e6f0-4dd2-b503-602700e35d82',
    3,
    'David Barbero Pro',
    'barbero@barberia.com',
    '$2b$10$dyALMiEBnTxm4ofTNw2/kOkdcC0EJaP7P.f8VZvHPbwbKqg6wKD7u',
    'BARBER',
    'ACTIVO',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'
)
ON CONFLICT (id) DO UPDATE SET
    nombre_completo = EXCLUDED.nombre_completo,
    correo = EXCLUDED.correo,
    contrasena_hash = EXCLUDED.contrasena_hash,
    id_rol = EXCLUDED.id_rol,
    rol = EXCLUDED.rol,
    estado = EXCLUDED.estado,
    tenant_id = EXCLUDED.tenant_id;

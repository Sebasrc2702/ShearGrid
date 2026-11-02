import {
  boolean,
  date,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  time,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { ESTADOS_CUENTA, ROLES_USUARIO, TIPOS_EVENTO_AGENDA } from '@/shared/enums';

export const estadoCuentaEnum = pgEnum('estado_cuenta_enum', ESTADOS_CUENTA);
export const rolUsuarioEnum = pgEnum('rol_usuario_enum', ROLES_USUARIO);
export const tipoEventoAgendaEnum = pgEnum(
  'tipo_evento_agenda_enum',
  TIPOS_EVENTO_AGENDA,
);

// 1. Tenants (Barberías)
export const tenants = pgTable('tenants', {
  id: uuid('id').defaultRandom().primaryKey(),
  nombreComercial: varchar('nombre_comercial', { length: 150 }).notNull(),
  slugUrl: varchar('slug_url', { length: 100 }).notNull().unique(),
  estadoCuenta: estadoCuentaEnum('estado_cuenta').default('ACTIVO').notNull(),
  logoUrl: text('logo_url'),
  bannerUrl: text('banner_url'),
  direccion: varchar('direccion', { length: 255 }),
  telefono: varchar('telefono', { length: 30 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ==============================================================================
// RBAC Relacional (Roles, Módulos, Opciones, Permisos)
// ==============================================================================

// 2. Roles
export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  nombre: varchar('nombre', { length: 50 }).notNull().unique(),
  estado: varchar('estado', { length: 20 }).default('ACTIVO').notNull(),
  descripcion: text('descripcion'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 3. Módulos
export const modulos = pgTable('modulos', {
  id: serial('id').primaryKey(),
  nombre: varchar('nombre', { length: 100 }).notNull(),
  codigo: varchar('codigo', { length: 50 }).notNull().unique(),
  orden: integer('orden').default(1).notNull(),
  activo: boolean('activo').default(true).notNull(),
});

// 4. Opciones / Rutas
export const opciones = pgTable('opciones', {
  id: serial('id').primaryKey(),
  idModulo: integer('id_modulo')
    .references(() => modulos.id, { onDelete: 'cascade' })
    .notNull(),
  nombre: varchar('nombre', { length: 100 }).notNull(),
  ruta: varchar('ruta', { length: 100 }).notNull(),
  activo: boolean('activo').default(true).notNull(),
});

// 5. Roles - Módulos
export const rolesModulos = pgTable(
  'roles_modulos',
  {
    idRol: integer('id_rol')
      .references(() => roles.id, { onDelete: 'cascade' })
      .notNull(),
    idModulo: integer('id_modulo')
      .references(() => modulos.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.idRol, t.idModulo] })],
);

// 6. Roles - Opciones
export const rolesOpcion = pgTable(
  'roles_opcion',
  {
    idRol: integer('id_rol')
      .references(() => roles.id, { onDelete: 'cascade' })
      .notNull(),
    idOpcion: integer('id_opcion')
      .references(() => opciones.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.idRol, t.idOpcion] })],
);

// 7. Roles - Permisos
export const rolesOpcionPermisos = pgTable('roles_opcion_permisos', {
  id: serial('id').primaryKey(),
  idRol: integer('id_rol')
    .references(() => roles.id, { onDelete: 'cascade' })
    .notNull(),
  idOpcion: integer('id_opcion')
    .references(() => opciones.id, { onDelete: 'cascade' })
    .notNull(),
  puedeCrear: boolean('puede_crear').default(false).notNull(),
  puedeEditar: boolean('puede_editar').default(false).notNull(),
  puedeConsultar: boolean('puede_consultar').default(true).notNull(),
});

// ==============================================================================
// Usuarios y Operación
// ==============================================================================

// 8. Usuarios
export const usuarios = pgTable('usuarios', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  idRol: integer('id_rol').references(() => roles.id),
  nombreCompleto: varchar('nombre_completo', { length: 150 }).notNull(),
  correo: varchar('correo', { length: 254 }).notNull().unique(),
  contrasenaHash: varchar('contrasena_hash', { length: 255 }).notNull(),
  rol: rolUsuarioEnum('rol').notNull(),
  estado: varchar('estado', { length: 20 }).default('ACTIVO').notNull(),
  fotoUrl: text('foto_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 9. Horarios de Barberos
export const horariosBarbero = pgTable('horarios_barbero', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  usuarioId: uuid('usuario_id')
    .references(() => usuarios.id)
    .notNull(),
  diaSemana: smallint('dia_semana').notNull(),
  horaInicio: time('hora_inicio').notNull(),
  horaFin: time('hora_fin').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 10. Catálogo de Servicios
export const servicios = pgTable('servicios', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  nombre: varchar('nombre', { length: 120 }).notNull(),
  categoria: varchar('categoria', { length: 50 }).default('Cortes'),
  duracionMinutos: integer('duracion_minutos').notNull(),
  precioReferencial: numeric('precio_referencial', {
    precision: 10,
    scale: 2,
  }).notNull(),
  descripcion: text('descripcion'),
  iconoEstilo: varchar('icono_estilo', { length: 30 }).default('CORTE'),
  popular: boolean('popular').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 11. Citas y Agendamientos (Estructura Limpia y Simplificada)
export const citas = pgTable('citas', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id')
    .references(() => tenants.id, { onDelete: 'cascade' })
    .notNull(),
  barberoId: uuid('barbero_id')
    .references(() => usuarios.id, { onDelete: 'cascade' })
    .notNull(),
  servicioId: uuid('servicio_id').references(() => servicios.id, {
    onDelete: 'set null',
  }),
  fecha: date('fecha', { mode: 'string' }).notNull(),
  horaInicio: time('hora_inicio').notNull(),
  horaFin: time('hora_fin').notNull(),
  estado: varchar('estado', { length: 20 }).default('CONFIRMADA').notNull(), // 'CONFIRMADA', 'NO_CONFIRMADA', 'CANCELADA', 'BLOQUEO'
  clienteNombre: varchar('cliente_nombre', { length: 150 }),
  clienteTelefono: varchar('cliente_telefono', { length: 30 }),
  clienteCorreo: varchar('cliente_correo', { length: 254 }),
  tokenCancelacion: uuid('token_cancelacion').defaultRandom(),
  googleEventId: text('google_event_id'),
  recordatorioEnviado: boolean('recordatorio_enviado').default(false).notNull(),
  notas: text('notas'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// Alias de retrocompatibilidad
export const citasBloqueos = citas;

export const ESTADOS_CUENTA = ['ACTIVO', 'PAUSADO', 'SUSPENDIDO'] as const;
export type EstadoCuenta = (typeof ESTADOS_CUENTA)[number];

export const ROLES_USUARIO = ['SUPERADMIN', 'ADMIN', 'OWNER', 'BARBER'] as const;
export type RolUsuario = (typeof ROLES_USUARIO)[number];

export const ESTADOS_CITA = ['CONFIRMADA', 'NO_CONFIRMADA', 'CANCELADA', 'BLOQUEO'] as const;
export type EstadoCita = (typeof ESTADOS_CITA)[number];

// Alias de retrocompatibilidad
export const TIPOS_EVENTO_AGENDA = ['CITA_CLIENTE', 'BLOQUEO_MANUAL'] as const;
export type TipoEventoAgenda = (typeof TIPOS_EVENTO_AGENDA)[number];

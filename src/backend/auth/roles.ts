import 'server-only';
import type { RolUsuario } from '@/shared/enums';

export type RolAcceso = RolUsuario | 'CLIENTE_FINAL';

export type Permiso =
  | 'gestionar-plataforma'
  | 'gestionar-barberia'
  | 'gestionar-agenda'
  | 'ver-agenda'
  | 'reservar';

const PERMISOS_POR_ROL: Record<RolAcceso, readonly Permiso[]> = {
  SUPERADMIN: [
    'gestionar-plataforma',
    'gestionar-barberia',
    'gestionar-agenda',
    'ver-agenda',
  ],
  ADMIN: ['gestionar-barberia', 'gestionar-agenda', 'ver-agenda'],
  OWNER: ['gestionar-barberia', 'gestionar-agenda', 'ver-agenda'],
  BARBER: ['gestionar-agenda', 'ver-agenda'],
  CLIENTE_FINAL: ['reservar'],
};

export function tienePermiso(rol: RolAcceso, permiso: Permiso): boolean {
  return PERMISOS_POR_ROL[rol].includes(permiso);
}

export function esRolInterno(rol: RolAcceso): rol is RolUsuario {
  return rol !== 'CLIENTE_FINAL';
}

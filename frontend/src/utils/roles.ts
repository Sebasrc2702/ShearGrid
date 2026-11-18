import { Usuario } from '../types';

const ADMIN_ROLES = new Set(['SUPERADMIN', 'ADMIN', 'OWNER']);

/**
 * Resuelve el rol efectivo del usuario priorizando la fuente autoritativa RBAC
 * (`id_rol` y `rol_nombre`) sobre la columna de texto heredada `rol`.
 */
export function getEffectiveRole(user?: Usuario | null): string {
  if (!user) return 'BARBER';
  if (Number(user.id_rol) === 1) return 'SUPERADMIN';
  if (Number(user.id_rol) === 3) return 'BARBER';

  const raw = String(user.rol_nombre || user.rol || '').trim().toUpperCase();
  if (raw === 'BARBERO') return 'BARBER';
  if (raw) return raw;
  if (Number(user.id_rol) === 2) return 'OWNER';
  return 'BARBER';
}

/**
 * Política estricta (Default-Deny): solo SUPERADMIN, ADMIN y OWNER tienen vista administrativa.
 */
export function isAdminRole(user?: Usuario | null): boolean {
  if (!user) return false;
  if (Number(user.id_rol) === 3) return false;
  return ADMIN_ROLES.has(getEffectiveRole(user));
}

export function isSuperAdminRole(user?: Usuario | null): boolean {
  if (!user) return false;
  return getEffectiveRole(user) === 'SUPERADMIN';
}

/**
 * Todo usuario que no pertenezca a un rol administrativo se restringe estrictamente
 * a su perfil, agenda, horarios y bloqueos individuales.
 */
export function isBarberUser(user?: Usuario | null): boolean {
  return !isAdminRole(user);
}

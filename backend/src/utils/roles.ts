const ROLES_ADMINISTRATIVOS = new Set(['SUPERADMIN', 'ADMIN', 'OWNER']);

/**
 * Normaliza el nombre de rol priorizando la tabla RBAC (`roles.nombre`) sobre columnas heredadas.
 */
export function normalizarRol(rol?: string | null, idRol?: number | null): string {
  const limpio = String(rol || '').trim().toUpperCase();
  if (limpio) {
    if (limpio === 'BARBERO') return 'BARBER';
    return limpio;
  }
  if (idRol === 1) return 'SUPERADMIN';
  if (idRol === 2) return 'OWNER';
  return 'BARBER';
}

/**
 * Determina bajo política estricta (Default-Deny) si el usuario tiene privilegios administrativos
 * (SUPERADMIN, ADMIN u OWNER). Cualquier otro rol (BARBER, BARBERO, roles operativos) retorna false.
 */
export function esRolAdministrativo(rol?: string | null, idRol?: number | null): boolean {
  if (Number(idRol) === 3) {
    return false;
  }
  const rolNorm = normalizarRol(rol, idRol);
  return ROLES_ADMINISTRATIVOS.has(rolNorm);
}

export function esRolSuperAdmin(rol?: string | null, idRol?: number | null): boolean {
  if (Number(idRol) === 1) return true;
  return normalizarRol(rol, idRol) === 'SUPERADMIN';
}

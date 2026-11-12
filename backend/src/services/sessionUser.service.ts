import { pool } from '../config/db';

/** Estado actual del usuario en la base de datos, usado para autorizar cada petición. */
export interface SessionUser {
  id: string;
  tenantId: string | null;
  rol: string;
  idRol: number;
  nombre: string;
  correo: string;
  activo: boolean;
  /** La barbería del usuario está suspendida o pausada. */
  tenantBloqueado: boolean;
}

// Caché corta para no consultar la base en cada petición de una misma pantalla.
// Un usuario desactivado pierde el acceso, como máximo, al vencer este tiempo.
const VIGENCIA_CACHE_MS = 30_000;
const cache = new Map<string, { venceEn: number; usuario: SessionUser }>();

export async function getSessionUser(userId: string): Promise<SessionUser | null> {
  const enCache = cache.get(userId);
  if (enCache && enCache.venceEn > Date.now()) {
    return enCache.usuario;
  }
  cache.delete(userId);

  const { rows } = await pool.query(
    `SELECT
       u.id::text AS id,
       u.tenant_id::text AS tenant_id,
       u.id_rol,
       u.nombre_completo,
       u.correo,
       UPPER(COALESCE(u.rol::text, r.nombre, 'BARBER')) AS rol,
       UPPER(COALESCE(u.estado::text, '')) AS estado,
       UPPER(COALESCE(t.estado_cuenta::text, '')) AS tenant_estado
     FROM usuarios u
     LEFT JOIN roles r ON u.id_rol = r.id
     LEFT JOIN tenants t ON u.tenant_id = t.id
     WHERE u.id::text = $1
     LIMIT 1`,
    [userId]
  );

  const row = rows[0];
  if (!row) return null;

  const usuario: SessionUser = {
    id: row.id,
    tenantId: row.tenant_id || null,
    rol: row.rol,
    idRol: Number(row.id_rol ?? 0),
    nombre: row.nombre_completo,
    correo: row.correo,
    activo: row.estado === 'ACTIVO',
    tenantBloqueado: row.tenant_estado === 'SUSPENDIDO' || row.tenant_estado === 'PAUSADO',
  };

  cache.set(userId, { venceEn: Date.now() + VIGENCIA_CACHE_MS, usuario });
  return usuario;
}

/** Olvida el estado en caché de un usuario (o de todos) para que el próximo acceso lea la base. */
export function invalidateSessionUser(userId?: string): void {
  if (userId) {
    cache.delete(userId);
  } else {
    cache.clear();
  }
}

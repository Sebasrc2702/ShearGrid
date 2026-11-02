import { SignJWT, jwtVerify } from 'jose';
import type { RolUsuario } from '@/shared/enums';

export interface SesionUsuario {
  id: string;
  correo: string;
  rol: RolUsuario;
  tenantId: string | null;
}

export const NOMBRE_COOKIE_SESION = 'barberflow_session';
export const DURACION_SESION_SEGUNDOS = 60 * 60 * 24 * 7; // 7 días

const CLAVE_SECRETA = new TextEncoder().encode(
  process.env.SESSION_SECRET ||
    process.env.JWT_SECRET ||
    'barberflow-rbac-secret-key-32-chars-long-security-2026',
);

export async function crearTokenSesion(payload: SesionUsuario): Promise<string> {
  return await new SignJWT({
    id: payload.id,
    correo: payload.correo,
    rol: payload.rol,
    tenantId: payload.tenantId,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SESION_SEGUNDOS}s`)
    .sign(CLAVE_SECRETA);
}

export async function verificarTokenSesion(
  token: string,
): Promise<SesionUsuario | null> {
  try {
    const { payload } = await jwtVerify(token, CLAVE_SECRETA);
    if (!payload.id || !payload.correo || !payload.rol) {
      return null;
    }
    return {
      id: String(payload.id),
      correo: String(payload.correo),
      rol: payload.rol as RolUsuario,
      tenantId: payload.tenantId ? String(payload.tenantId) : null,
    };
  } catch {
    return null;
  }
}

export function obtenerRutaPorRol(rol: RolUsuario): string {
  switch (rol) {
    case 'SUPERADMIN':
      return '/dashboard/admin';
    case 'OWNER':
    case 'ADMIN':
      return '/dashboard/negocio';
    case 'BARBER':
      return '/dashboard/agenda';
    default:
      return '/dashboard';
  }
}


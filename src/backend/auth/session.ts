import 'server-only';
import { cookies } from 'next/headers';
import {
  crearTokenSesion,
  DURACION_SESION_SEGUNDOS,
  NOMBRE_COOKIE_SESION,
  verificarTokenSesion,
  type SesionUsuario,
} from './jwt';

export async function establecerCookieSesion(sesion: SesionUsuario): Promise<string> {
  const token = await crearTokenSesion(sesion);
  const cookieStore = await cookies();

  cookieStore.set(NOMBRE_COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DURACION_SESION_SEGUNDOS,
  });

  return token;
}

export async function obtenerSesionActual(): Promise<SesionUsuario | null> {
  const cookieStore = await cookies();
  const tokenCookie = cookieStore.get(NOMBRE_COOKIE_SESION);

  if (!tokenCookie?.value) {
    return null;
  }

  return await verificarTokenSesion(tokenCookie.value);
}

export async function eliminarCookieSesion(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(NOMBRE_COOKIE_SESION);
}


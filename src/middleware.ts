import { NextResponse, type NextRequest } from 'next/server';
import {
  NOMBRE_COOKIE_SESION,
  obtenerRutaPorRol,
  verificarTokenSesion,
} from '@/backend/auth/jwt';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const tokenCookie = request.cookies.get(NOMBRE_COOKIE_SESION);
  const sesion = tokenCookie ? await verificarTokenSesion(tokenCookie.value) : null;

  // Si el usuario ya está autenticado e intenta ir a /login, redirigir a su panel
  if (pathname === '/login') {
    if (sesion) {
      const rutaDestino = obtenerRutaPorRol(sesion.rol);
      return NextResponse.redirect(new URL(rutaDestino, request.url));
    }
    return NextResponse.next();
  }

  // Rutas protegidas: /dashboard/*
  if (pathname.startsWith('/dashboard')) {
    // 1. Si no hay sesión válida, redirigir al login
    if (!sesion) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('from', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // 2. Si accede a la raíz /dashboard, redirigir a su página designada según rol
    if (pathname === '/dashboard' || pathname === '/dashboard/') {
      const rutaDestino = obtenerRutaPorRol(sesion.rol);
      return NextResponse.redirect(new URL(rutaDestino, request.url));
    }

    // 3. RBAC: Proteger el Panel Global de Superadmin (/dashboard/admin/*)
    // Solo SUPERADMIN puede ingresar.
    if (pathname.startsWith('/dashboard/admin')) {
      if (sesion.rol !== 'SUPERADMIN') {
        const rutaRedireccion = obtenerRutaPorRol(sesion.rol);
        return NextResponse.redirect(new URL(rutaRedireccion, request.url));
      }
    }

    // 4. RBAC: Proteger rutas de configuración y negocio (/dashboard/negocio/*, /dashboard/servicios/*)
    // BARBER no puede acceder a configuración de negocio ni administración de servicios.
    if (
      pathname.startsWith('/dashboard/negocio') ||
      pathname.startsWith('/dashboard/servicios')
    ) {
      if (sesion.rol === 'BARBER') {
        return NextResponse.redirect(new URL('/dashboard/agenda', request.url));
      }
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/login'],
};


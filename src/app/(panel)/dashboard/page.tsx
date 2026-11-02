import { redirect } from 'next/navigation';
import { obtenerSesionActual } from '@/backend/auth/session';
import { obtenerRutaPorRol } from '@/backend/auth/jwt';

export default async function PaginaDashboard() {
  const sesion = await obtenerSesionActual();

  if (!sesion) {
    redirect('/login');
  }

  redirect(obtenerRutaPorRol(sesion.rol));
}

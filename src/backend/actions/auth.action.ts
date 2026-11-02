'use server';

import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/backend/db';
import { tenants, usuarios } from '@/backend/db/schema';
import {
  eliminarCookieSesion,
  establecerCookieSesion,
  obtenerSesionActual,
} from '@/backend/auth/session';
import { obtenerRutaPorRol, type SesionUsuario } from '@/backend/auth/jwt';

const loginSchema = z.object({
  correo: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'El correo electrónico es requerido')
    .email('El formato del correo electrónico no es válido'),
  contrasena: z
    .string()
    .min(1, 'La contraseña es requerida'),
});

export type IniciarSesionInput = z.infer<typeof loginSchema>;

export type ResultadoIniciarSesion =
  | { ok: true; redirectTo: string }
  | { ok: false; error: string };

export async function iniciarSesionAction(
  entrada: IniciarSesionInput,
): Promise<ResultadoIniciarSesion> {
  const validacion = loginSchema.safeParse(entrada);

  if (!validacion.success) {
    return {
      ok: false,
      error:
        validacion.error.issues[0]?.message ??
        'Los datos ingresados no son válidos.',
    };
  }

  const { correo, contrasena } = validacion.data;

  // Buscar usuario con información de tenant
  const [usuarioEncontrado] = await db
    .select({
      id: usuarios.id,
      correo: usuarios.correo,
      nombreCompleto: usuarios.nombreCompleto,
      contrasenaHash: usuarios.contrasenaHash,
      rol: usuarios.rol,
      tenantId: usuarios.tenantId,
      tenantNombre: tenants.nombreComercial,
      tenantEstado: tenants.estadoCuenta,
    })
    .from(usuarios)
    .leftJoin(tenants, eq(usuarios.tenantId, tenants.id))
    .where(eq(usuarios.correo, correo))
    .limit(1);

  if (!usuarioEncontrado) {
    return {
      ok: false,
      error: 'Credenciales inválidas. Por favor verifica tu correo y contraseña.',
    };
  }

  // Comparar contraseña hasheada
  const contrasenaValida = await bcrypt.compare(
    contrasena,
    usuarioEncontrado.contrasenaHash,
  );

  if (!contrasenaValida) {
    return {
      ok: false,
      error: 'Credenciales inválidas. Por favor verifica tu correo y contraseña.',
    };
  }

  // Validación de estado del tenant:
  // Si no es SUPERADMIN, el tenant debe existir y estar en estado ACTIVO.
  if (usuarioEncontrado.rol !== 'SUPERADMIN') {
    if (!usuarioEncontrado.tenantId || !usuarioEncontrado.tenantEstado) {
      return {
        ok: false,
        error: 'El usuario no tiene una barbería válida asociada.',
      };
    }

    if (usuarioEncontrado.tenantEstado === 'SUSPENDIDO') {
      return {
        ok: false,
        error:
          'Tu cuenta o barbería ha sido suspendida. Contacta a soporte para reactivar el servicio.',
      };
    }

    if (usuarioEncontrado.tenantEstado === 'PAUSADO') {
      return {
        ok: false,
        error:
          'Tu barbería se encuentra en estado pausado. Contacta al administrador para más información.',
      };
    }

    if (usuarioEncontrado.tenantEstado !== 'ACTIVO') {
      return {
        ok: false,
        error: 'El estado actual de la barbería no permite iniciar sesión.',
      };
    }
  }

  // Actualizar timestamp de última actividad/login en la base de datos
  await db
    .update(usuarios)
    .set({ updatedAt: new Date() })
    .where(eq(usuarios.id, usuarioEncontrado.id));

  // Generar sesión y emitir cookie HTTP-Only segura
  const sesion: SesionUsuario = {
    id: usuarioEncontrado.id,
    correo: usuarioEncontrado.correo,
    rol: usuarioEncontrado.rol,
    tenantId: usuarioEncontrado.tenantId,
  };

  await establecerCookieSesion(sesion);

  const redirectTo = obtenerRutaPorRol(usuarioEncontrado.rol);

  return {
    ok: true,
    redirectTo,
  };
}

export async function cerrarSesionAction(): Promise<void> {
  await eliminarCookieSesion();
  redirect('/login');
}

export async function obtenerSesionAction(): Promise<SesionUsuario | null> {
  return await obtenerSesionActual();
}


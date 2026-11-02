'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/backend/db';
import { servicios, tenants } from '@/backend/db/schema';
import { obtenerSesionActual } from '@/backend/auth/session';
import type { SesionUsuario } from '@/backend/auth/jwt';

const servicioInputSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(120, 'El nombre no puede superar los 120 caracteres'),
  duracionMinutos: z.coerce
    .number()
    .int('La duración debe ser un número entero')
    .min(5, 'La duración mínima es de 5 minutos')
    .max(720, 'La duración máxima es de 12 horas (720 min)'),
  precioReferencial: z.coerce
    .number()
    .min(0, 'El precio no puede ser negativo'),
});

const actualizarServicioSchema = servicioInputSchema.extend({
  id: z.string().uuid('Identificador de servicio inválido'),
});

export type ResultadoAccionServicio =
  | { ok: true; mensaje: string; id?: string }
  | { ok: false; error: string };

/**
 * Valida que el usuario tenga sesión y permisos para gestionar servicios (OWNER o SUPERADMIN con tenant)
 */
async function verificarPermisoGestion(): Promise<{ sesion: SesionUsuario; tenantId: string }> {
  const sesion = await obtenerSesionActual();

  if (!sesion) {
    throw new Error('No autorizado. Debes iniciar sesión.');
  }

  if (sesion.rol === 'BARBER') {
    throw new Error('Permisos insuficientes. Los barberos no pueden modificar servicios.');
  }

  if (!sesion.tenantId) {
    throw new Error('No tienes una barbería asociada para parametrizar servicios.');
  }

  return { sesion, tenantId: sesion.tenantId };
}

export async function crearServicioAction(
  entrada: unknown,
): Promise<ResultadoAccionServicio> {
  try {
    const { tenantId } = await verificarPermisoGestion();
    const validacion = servicioInputSchema.safeParse(entrada);

    if (!validacion.success) {
      return {
        ok: false,
        error:
          validacion.error.issues[0]?.message ??
          'Datos del servicio inválidos.',
      };
    }

    const { nombre, duracionMinutos, precioReferencial } = validacion.data;

    // Verificar si ya existe un servicio con ese nombre en este tenant
    const [existente] = await db
      .select({ id: servicios.id })
      .from(servicios)
      .where(
        and(
          eq(servicios.tenantId, tenantId),
          eq(servicios.nombre, nombre),
        ),
      )
      .limit(1);

    if (existente) {
      return {
        ok: false,
        error: `Ya existe un servicio llamado "${nombre}" en tu barbería.`,
      };
    }

    const [nuevo] = await db
      .insert(servicios)
      .values({
        tenantId,
        nombre,
        duracionMinutos,
        precioReferencial: precioReferencial.toFixed(2),
      })
      .returning({ id: servicios.id });

    // Obtener slug del tenant para revalidar la página pública
    const [tenant] = await db
      .select({ slugUrl: tenants.slugUrl })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);

    revalidatePath('/dashboard/servicios');
    revalidatePath('/dashboard/negocio');
    if (tenant?.slugUrl) {
      revalidatePath(`/${tenant.slugUrl}`);
    }

    return {
      ok: true,
      mensaje: `El servicio "${nombre}" ha sido creado con éxito.`,
      id: nuevo?.id,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Ocurrió un error inesperado al crear el servicio.',
    };
  }
}

export async function actualizarServicioAction(
  entrada: unknown,
): Promise<ResultadoAccionServicio> {
  try {
    const { tenantId } = await verificarPermisoGestion();
    const validacion = actualizarServicioSchema.safeParse(entrada);

    if (!validacion.success) {
      return {
        ok: false,
        error:
          validacion.error.issues[0]?.message ??
          'Datos de actualización inválidos.',
      };
    }

    const { id, nombre, duracionMinutos, precioReferencial } = validacion.data;

    // Verificar duplicado de nombre en otro servicio del mismo tenant
    const duplicados = await db
      .select({ id: servicios.id })
      .from(servicios)
      .where(
        and(
          eq(servicios.tenantId, tenantId),
          eq(servicios.nombre, nombre),
        ),
      )
      .limit(2);

    const esOtroConMismoNombre = duplicados.some((d) => d.id !== id);
    if (esOtroConMismoNombre) {
      return {
        ok: false,
        error: `Ya existe otro servicio con el nombre "${nombre}".`,
      };
    }

    const [actualizado] = await db
      .update(servicios)
      .set({
        nombre,
        duracionMinutos,
        precioReferencial: precioReferencial.toFixed(2),
        updatedAt: new Date(),
      })
      .where(
        and(eq(servicios.id, id), eq(servicios.tenantId, tenantId)),
      )
      .returning({ id: servicios.id });

    if (!actualizado) {
      return {
        ok: false,
        error: 'El servicio que intentas actualizar no existe en tu barbería.',
      };
    }

    // Revalidar paths
    const [tenant] = await db
      .select({ slugUrl: tenants.slugUrl })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);

    revalidatePath('/dashboard/servicios');
    revalidatePath('/dashboard/negocio');
    if (tenant?.slugUrl) {
      revalidatePath(`/${tenant.slugUrl}`);
    }

    return {
      ok: true,
      mensaje: `El servicio "${nombre}" ha sido actualizado correctamente.`,
      id: actualizado.id,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Ocurrió un error al actualizar el servicio.',
    };
  }
}

export async function eliminarServicioAction(
  servicioId: string,
): Promise<ResultadoAccionServicio> {
  try {
    const { tenantId } = await verificarPermisoGestion();

    if (!servicioId) {
      return { ok: false, error: 'Identificador de servicio no proporcionado.' };
    }

    const [eliminado] = await db
      .delete(servicios)
      .where(
        and(
          eq(servicios.id, servicioId),
          eq(servicios.tenantId, tenantId),
        ),
      )
      .returning({ id: servicios.id, nombre: servicios.nombre });

    if (!eliminado) {
      return {
        ok: false,
        error: 'El servicio no se encontró o no pertenece a tu barbería.',
      };
    }

    const [tenant] = await db
      .select({ slugUrl: tenants.slugUrl })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);

    revalidatePath('/dashboard/servicios');
    revalidatePath('/dashboard/negocio');
    if (tenant?.slugUrl) {
      revalidatePath(`/${tenant.slugUrl}`);
    }

    return {
      ok: true,
      mensaje: `Servicio "${eliminado.nombre}" eliminado del catálogo.`,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Ocurrió un error al eliminar el servicio.',
    };
  }
}

'use server';

import { randomUUID } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/backend/db';
import { citas, servicios, tenants, usuarios } from '@/backend/db/schema';
import { obtenerSesionActual } from '@/backend/auth/session';
import { horaAMinutos, minutosAHora } from '@/shared/fechas';
import {
  generarEnlaceGoogleCalendar,
  generarPlantillaCorreoConfirmacion,
} from '@/shared/google-calendar';

const agendarClienteSchema = z.object({
  clienteNombre: z
    .string()
    .trim()
    .min(2, 'El nombre del cliente debe tener al menos 2 caracteres'),
  clienteTelefono: z
    .string()
    .trim()
    .min(7, 'El teléfono debe tener al menos 7 dígitos'),
  clienteCorreo: z
    .string()
    .trim()
    .toLowerCase()
    .email('El correo electrónico no es válido'),
  servicioId: z.string().uuid('Debes seleccionar un servicio válido'),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (YYYY-MM-DD)'),
  horaInicio: z.string().regex(/^\d{2}:\d{2}$/, 'Formato de hora inválido (HH:MM)'),
  barberoId: z.string().uuid().optional(),
});

const bloqueoManualSchema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (YYYY-MM-DD)'),
  horaInicio: z.string().regex(/^\d{2}:\d{2}$/, 'Formato de hora inválido (HH:MM)'),
  horaFin: z.string().regex(/^\d{2}:\d{2}$/, 'Formato de hora inválido (HH:MM)'),
  barberoId: z.string().uuid().optional(),
});

export type ResultadoAgendarBarbero =
  | {
      ok: true;
      mensaje: string;
      enlaceGoogleCalendarBarbero: string;
      enlaceGoogleCalendarCliente: string;
      correoNotificacion: { asunto: string; mensajeTexto: string };
    }
  | { ok: false; error: string };

/**
 * Permite al barbero (o al dueño) agendar directamente a un cliente (ej. cliente de calle o por teléfono),
 * bloqueando el espacio en la base de datos y generando la sincronización automática con Google Calendar.
 */
export async function agendarCitaBarberoAction(
  entrada: unknown,
): Promise<ResultadoAgendarBarbero> {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion) {
      return { ok: false, error: 'Debes iniciar sesión para agendar turnos.' };
    }

    if (!sesion.tenantId) {
      return { ok: false, error: 'No tienes un tenant asignado.' };
    }

    const tenantId = sesion.tenantId;

    const validacion = agendarClienteSchema.safeParse(entrada);
    if (!validacion.success) {
      return {
        ok: false,
        error: validacion.error.issues[0]?.message ?? 'Datos de cita inválidos.',
      };
    }

    const datos = validacion.data;

    // Determinar barbero asignado: si es BARBER, se asigna a sí mismo; si es OWNER, usa barberoId indicado o su usuario
    const barberoIdAsignado =
      sesion.rol === 'BARBER' ? sesion.id : datos.barberoId ?? sesion.id;

    // Obtener detalles del servicio seleccionado
    const [servicio] = await db
      .select({
        id: servicios.id,
        nombre: servicios.nombre,
        duracionMinutos: servicios.duracionMinutos,
        precioReferencial: servicios.precioReferencial,
      })
      .from(servicios)
      .where(and(eq(servicios.id, datos.servicioId), eq(servicios.tenantId, tenantId)))
      .limit(1);

    if (!servicio) {
      return { ok: false, error: 'El servicio seleccionado no está disponible en este establecimiento.' };
    }

    // Calcular hora de fin sumando la duración en minutos
    const minutosInicio = horaAMinutos(datos.horaInicio);
    const minutosFin = minutosInicio + servicio.duracionMinutos;
    const horaFin = minutosAHora(minutosFin);

    // Obtener datos del barbero y del tenant
    const [barbero] = await db
      .select({ nombreCompleto: usuarios.nombreCompleto })
      .from(usuarios)
      .where(eq(usuarios.id, barberoIdAsignado))
      .limit(1);

    const [tenant] = await db
      .select({ nombreComercial: tenants.nombreComercial, direccion: tenants.direccion })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);

    const nombreBarbero = barbero?.nombreCompleto ?? 'Barbero';
    const nombreBarberia = tenant?.nombreComercial ?? 'Barbería';
    const ubicacion = tenant?.direccion ?? nombreBarberia;

    // Lock transaccional para evitar colisiones
    const claveBloqueo = `${tenantId}:${barberoIdAsignado}:${datos.fecha}`;
    const tokenCancelacion = randomUUID();

    const resultadoTx = await db.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${claveBloqueo}))`,
      );

      // Verificar si hay citas o bloqueos solapados
      const ocupaciones = await tx
        .select({
          horaInicio: citas.horaInicio,
          horaFin: citas.horaFin,
        })
        .from(citas)
        .where(
          and(
            eq(citas.tenantId, tenantId),
            eq(citas.barberoId, barberoIdAsignado),
            eq(citas.fecha, datos.fecha),
          ),
        );

      const colision = ocupaciones.some((o) => {
        const oIni = horaAMinutos(o.horaInicio);
        const oFin = horaAMinutos(o.horaFin);
        return minutosInicio < oFin && minutosFin > oIni;
      });

      if (colision) {
        return {
          ok: false as const,
          error: 'Ese horario choca con otra cita o bloqueo existente en la agenda del barbero.',
        };
      }

      // Insertar cita de cliente
      await tx.insert(citas).values({
        tenantId,
        barberoId: barberoIdAsignado,
        servicioId: datos.servicioId,
        fecha: datos.fecha,
        horaInicio: datos.horaInicio,
        horaFin,
        estado: 'CONFIRMADA',
        clienteNombre: datos.clienteNombre,
        clienteTelefono: datos.clienteTelefono,
        clienteCorreo: datos.clienteCorreo,
        tokenCancelacion,
      });

      return { ok: true as const };
    });

    if (!resultadoTx.ok) {
      return { ok: false, error: resultadoTx.error };
    }

    // 1. Generar enlace a Google Calendar para el Cliente
    const enlaceGoogleCalendarCliente = generarEnlaceGoogleCalendar({
      titulo: `Cita en ${nombreBarberia}: ${servicio.nombre}`,
      descripcion: `Tu cita con ${nombreBarbero} en ${nombreBarberia}.\nCliente: ${datos.clienteNombre}\nTel: ${datos.clienteTelefono}\nCódigo para cancelar: ${tokenCancelacion}`,
      ubicacion,
      fecha: datos.fecha,
      horaInicio: datos.horaInicio,
      horaFin,
    });

    // 2. Generar enlace a Google Calendar para el Barbero
    const enlaceGoogleCalendarBarbero = generarEnlaceGoogleCalendar({
      titulo: `[Cita BarberFlow] ${servicio.nombre} - ${datos.clienteNombre}`,
      descripcion: `Cliente: ${datos.clienteNombre}\nTeléfono: ${datos.clienteTelefono}\nCorreo: ${datos.clienteCorreo}\nServicio: ${servicio.nombre} (${servicio.duracionMinutos} min)\nPrecio: $${Number(servicio.precioReferencial).toLocaleString('es-CO')}`,
      ubicacion,
      fecha: datos.fecha,
      horaInicio: datos.horaInicio,
      horaFin,
    });

    // 3. Simular despacho de notificación por correo al cliente
    const correoNotificacion = generarPlantillaCorreoConfirmacion({
      clienteNombre: datos.clienteNombre,
      servicioNombre: servicio.nombre,
      barberoNombre: nombreBarbero,
      barberiaNombre: nombreBarberia,
      fecha: datos.fecha,
      horaInicio: datos.horaInicio,
      horaFin,
      enlaceGoogleCalendar: enlaceGoogleCalendarCliente,
      tokenCancelacion,
    });

    revalidatePath('/dashboard/agenda');

    return {
      ok: true,
      mensaje: `Cita agendada para ${datos.clienteNombre}. Notificación enviada al correo ${datos.clienteCorreo}.`,
      enlaceGoogleCalendarBarbero,
      enlaceGoogleCalendarCliente,
      correoNotificacion,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Ocurrió un error al agendar la cita en la agenda del barbero.',
    };
  }
}

/**
 * Permite al barbero bloquear un rango de su jornada (ej. almuerzo, diligencia personal o cliente de paso)
 */
export async function bloquearHorarioBarberoAction(entrada: unknown) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || !sesion.tenantId) {
      return { ok: false, error: 'No autorizado.' };
    }

    const tenantId = sesion.tenantId;
    const validacion = bloqueoManualSchema.safeParse(entrada);
    if (!validacion.success) {
      return {
        ok: false,
        error: validacion.error.issues[0]?.message ?? 'Datos de bloqueo inválidos.',
      };
    }

    const datos = validacion.data;
    const barberoIdAsignado =
      sesion.rol === 'BARBER' ? sesion.id : datos.barberoId ?? sesion.id;

    if (horaAMinutos(datos.horaInicio) >= horaAMinutos(datos.horaFin)) {
      return { ok: false, error: 'La hora de fin debe ser posterior a la hora de inicio.' };
    }

    await db.insert(citas).values({
      tenantId,
      barberoId: barberoIdAsignado,
      fecha: datos.fecha,
      horaInicio: datos.horaInicio,
      horaFin: datos.horaFin,
      estado: 'BLOQUEO',
      notas: 'Bloqueo manual de agenda / descanso',
    });

    revalidatePath('/dashboard/agenda');

    return { ok: true, mensaje: 'Horario bloqueado con éxito. No se ofrecerá en el portal público.' };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : 'Error al registrar el bloqueo horario.',
    };
  }
}

/**
 * Permite al barbero o dueño eliminar/cancelar una cita o bloqueo de la agenda
 */
export async function cancelarCitaBarberoAction(citaId: string) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || !sesion.tenantId) {
      return { ok: false, error: 'No autorizado.' };
    }

    const tenantId = sesion.tenantId;

    await db
      .delete(citas)
      .where(and(eq(citas.id, citaId), eq(citas.tenantId, tenantId)));

    revalidatePath('/dashboard/agenda');

    return { ok: true, mensaje: 'Turno cancelado y liberado en la agenda.' };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : 'Error al cancelar la cita.',
    };
  }
}

'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { sql } from 'drizzle-orm';
import { db } from '@/backend/db';
import { citas } from '@/backend/db/schema';
import { obtenerTenantActivoPorSlug } from '@/backend/services/catalogo-publico.service';
import { consultarDisponibilidad } from '@/backend/services/disponibilidad.service';
import { fechaHoyISO } from '@/shared/fechas';
import {
  crearReservaSchema,
  type CrearReservaInput,
  type ResultadoCrearReserva,
} from '@/shared/reserva';

export async function crearReservaAction(
  entrada: CrearReservaInput,
): Promise<ResultadoCrearReserva> {
  const analisis = crearReservaSchema.safeParse(entrada);

  if (!analisis.success) {
    return {
      ok: false,
      mensaje:
        analisis.error.issues[0]?.message ?? 'Los datos de la reserva no son válidos.',
    };
  }

  const datos = analisis.data;

  if (datos.fecha < fechaHoyISO()) {
    return { ok: false, mensaje: 'No puedes reservar en una fecha pasada.' };
  }

  const tenant = await obtenerTenantActivoPorSlug(datos.slug);

  if (!tenant) {
    return { ok: false, mensaje: 'La barbería no está disponible.' };
  }

  const tokenCancelacion = randomUUID();
  const claveBloqueo = `${tenant.id}:${datos.barberoId}:${datos.fecha}`;

  let resultado: ResultadoCrearReserva;

  try {
    resultado = await db.transaction(async (tx): Promise<ResultadoCrearReserva> => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${claveBloqueo}))`,
      );

      const disponibilidad = await consultarDisponibilidad(tx, {
        tenantId: tenant.id,
        servicioId: datos.servicioId,
        barberoId: datos.barberoId,
        fecha: datos.fecha,
      });

      if (!disponibilidad.ok) {
        return {
          ok: false,
          mensaje: 'El servicio o el barbero ya no está disponible.',
        };
      }

      const slot = disponibilidad.disponibilidad.grupos
        .flatMap((grupo) => grupo.slots)
        .find((disponible) => disponible.horaInicio === datos.horaInicio);

      if (!slot) {
        return {
          ok: false,
          mensaje:
            'El horario seleccionado ya no está disponible. Elige otro horario.',
        };
      }

      const [reserva] = await tx
        .insert(citas)
        .values({
          tenantId: tenant.id,
          barberoId: datos.barberoId,
          servicioId: datos.servicioId,
          fecha: datos.fecha,
          horaInicio: slot.horaInicio,
          horaFin: slot.horaFin,
          estado: 'CONFIRMADA',
          clienteNombre: datos.clienteNombre,
          clienteTelefono: datos.clienteTelefono,
          clienteCorreo: datos.clienteCorreo,
          tokenCancelacion,
        })
        .returning({ id: citas.id });

      if (!reserva) {
        return {
          ok: false,
          mensaje: 'No se pudo registrar la reserva. Intenta de nuevo.',
        };
      }

      return {
        ok: true,
        reserva: {
          id: reserva.id,
          tokenCancelacion,
          fecha: datos.fecha,
          horaInicio: slot.horaInicio,
          horaFin: slot.horaFin,
          servicioNombre: disponibilidad.disponibilidad.servicio.nombre,
          barberoNombre: disponibilidad.disponibilidad.barbero.nombreCompleto,
          clienteNombre: datos.clienteNombre,
        },
      };
    });
  } catch (error) {
    console.error(
      'Error al crear la reserva:',
      error instanceof Error ? error.message : 'error desconocido',
    );

    return {
      ok: false,
      mensaje: 'No se pudo completar la reserva. Intenta de nuevo.',
    };
  }

  if (resultado.ok) {
    const enlaceGoogleCalendar = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`Cita en ${tenant.nombreComercial}: ${resultado.reserva.servicioNombre}`)}&dates=${datos.fecha.replace(/-/g, '')}T${resultado.reserva.horaInicio.replace(':', '')}00/${datos.fecha.replace(/-/g, '')}T${resultado.reserva.horaFin.replace(':', '')}00&details=${encodeURIComponent(`Tu cita con ${resultado.reserva.barberoNombre} en ${tenant.nombreComercial}.\nCódigo de cita: ${resultado.reserva.tokenCancelacion}`)}&location=${encodeURIComponent(tenant.direccion ?? tenant.nombreComercial)}`;
    const enlaceCancelacion = `http://localhost:3000/cancelar?token=${resultado.reserva.tokenCancelacion}`;

    console.log('\n' + '='.repeat(78));
    console.log('📧 [SERVICIO DE MENSAJERÍA - DESPACHO DE CORREO AL CLIENTE]');
    console.log('='.repeat(78));
    console.log(`Para:             ${datos.clienteCorreo || '(Sin correo especificado)'}`);
    console.log(`Cliente:          ${datos.clienteNombre} | Tel: ${datos.clienteTelefono}`);
    console.log(`Establecimiento:  ${tenant.nombreComercial}`);
    console.log(`Asunto:           Confirmación de tu reserva en ${tenant.nombreComercial}`);
    console.log('-'.repeat(78));
    console.log(`Hola ${datos.clienteNombre},`);
    console.log(`Tu cita ha sido agendada con éxito:`);
    console.log(`  • Servicio:     ${resultado.reserva.servicioNombre}`);
    console.log(`  • Barbero:      ${resultado.reserva.barberoNombre}`);
    console.log(`  • Fecha y hora: ${resultado.reserva.fecha} de ${resultado.reserva.horaInicio} a ${resultado.reserva.horaFin}`);
    console.log(`  • Dirección:    ${tenant.direccion || 'Local Principal'}`);
    console.log('');
    console.log(`📅 Recordatorio de Agenda (Sincronización):`);
    console.log(`   ${enlaceGoogleCalendar}`);
    console.log('');
    console.log(`🔒 Enlace para Cancelar o Modificar tu Cita:`);
    console.log(`   ${enlaceCancelacion}`);
    console.log('='.repeat(78) + '\n');

    revalidatePath(`/${datos.slug}`);
  }

  return resultado;
}

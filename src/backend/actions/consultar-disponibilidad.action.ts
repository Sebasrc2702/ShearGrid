'use server';

import { db } from '@/backend/db';
import { obtenerTenantActivoPorSlug } from '@/backend/services/catalogo-publico.service';
import { consultarDisponibilidad } from '@/backend/services/disponibilidad.service';
import { fechaHoyISO } from '@/shared/fechas';
import {
  consultarDisponibilidadSchema,
  type ConsultarDisponibilidadInput,
  type ResultadoConsultarDisponibilidad,
} from '@/shared/reserva';

const MENSAJES_ERROR: Record<string, string> = {
  SERVICIO_NO_ENCONTRADO: 'El servicio seleccionado ya no está disponible.',
  BARBERO_NO_ENCONTRADO: 'El barbero seleccionado ya no está disponible.',
};

export async function consultarDisponibilidadAction(
  entrada: ConsultarDisponibilidadInput,
): Promise<ResultadoConsultarDisponibilidad> {
  const analisis = consultarDisponibilidadSchema.safeParse(entrada);

  if (!analisis.success) {
    return {
      ok: false,
      mensaje:
        analisis.error.issues[0]?.message ?? 'Los datos de consulta no son válidos.',
    };
  }

  const datos = analisis.data;

  if (datos.fecha < fechaHoyISO()) {
    return { ok: false, mensaje: 'No puedes consultar una fecha pasada.' };
  }

  const tenant = await obtenerTenantActivoPorSlug(datos.slug);

  if (!tenant) {
    return { ok: false, mensaje: 'La barbería no está disponible.' };
  }

  const resultado = await consultarDisponibilidad(db, {
    tenantId: tenant.id,
    servicioId: datos.servicioId,
    barberoId: datos.barberoId,
    fecha: datos.fecha,
  });

  if (!resultado.ok) {
    return {
      ok: false,
      mensaje: MENSAJES_ERROR[resultado.motivo] ?? 'No hay disponibilidad.',
    };
  }

  return { ok: true, disponibilidad: resultado.disponibilidad };
}

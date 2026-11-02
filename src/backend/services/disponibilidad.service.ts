import 'server-only';
import { and, asc, eq, ne } from 'drizzle-orm';
import type { PgDatabase } from 'drizzle-orm/pg-core';
import type { PostgresJsQueryResultHKT } from 'drizzle-orm/postgres-js';
import * as schema from '@/backend/db/schema';
import {
  citas,
  horariosBarbero,
  servicios,
  usuarios,
} from '@/backend/db/schema';
import {
  formatearFechaISO,
  horaAMinutos,
  minutosAHora,
  obtenerDiaSemana,
} from '@/shared/fechas';
import {
  GRUPOS_HORARIO,
  type BarberoPublico,
  type DisponibilidadPublica,
  type GrupoHorario,
  type ServicioPublico,
  type SlotDisponibilidad,
} from '@/shared/reserva';

const INTERVALO_MINUTOS = 15;
const MINUTOS_MEDIO_DIA = 12 * 60;
const MINUTOS_INICIO_NOCHE = 18 * 60;

export type EjecutorConsulta = PgDatabase<
  PostgresJsQueryResultHKT,
  typeof schema
>;

export type ParametrosDisponibilidad = {
  tenantId: string;
  servicioId: string;
  barberoId: string;
  fecha: string;
};

export type DisponibilidadResultado =
  | { ok: true; disponibilidad: DisponibilidadPublica }
  | {
      ok: false;
      motivo: 'SERVICIO_NO_ENCONTRADO' | 'BARBERO_NO_ENCONTRADO';
    };

function clasificarGrupo(minutos: number): GrupoHorario {
  if (minutos < MINUTOS_MEDIO_DIA) {
    return 'MANANA';
  }

  if (minutos < MINUTOS_INICIO_NOCHE) {
    return 'TARDE';
  }

  return 'NOCHE';
}

export async function consultarDisponibilidad(
  ejecutor: EjecutorConsulta,
  parametros: ParametrosDisponibilidad,
): Promise<DisponibilidadResultado> {
  const [servicio] = await ejecutor
    .select({
      id: servicios.id,
      nombre: servicios.nombre,
      duracionMinutos: servicios.duracionMinutos,
      precioReferencial: servicios.precioReferencial,
    })
    .from(servicios)
    .where(
      and(
        eq(servicios.id, parametros.servicioId),
        eq(servicios.tenantId, parametros.tenantId),
      ),
    )
    .limit(1);

  if (!servicio) {
    return { ok: false, motivo: 'SERVICIO_NO_ENCONTRADO' };
  }

  const [barbero] = await ejecutor
    .select({
      id: usuarios.id,
      nombreCompleto: usuarios.nombreCompleto,
      fotoUrl: usuarios.fotoUrl,
    })
    .from(usuarios)
    .where(
      and(
        eq(usuarios.id, parametros.barberoId),
        eq(usuarios.tenantId, parametros.tenantId),
        eq(usuarios.rol, 'BARBER'),
      ),
    )
    .limit(1);

  if (!barbero) {
    return { ok: false, motivo: 'BARBERO_NO_ENCONTRADO' };
  }

  const diaSemana = obtenerDiaSemana(parametros.fecha);

  const horarios = await ejecutor
    .select({
      horaInicio: horariosBarbero.horaInicio,
      horaFin: horariosBarbero.horaFin,
    })
    .from(horariosBarbero)
    .where(
      and(
        eq(horariosBarbero.tenantId, parametros.tenantId),
        eq(horariosBarbero.usuarioId, parametros.barberoId),
        eq(horariosBarbero.diaSemana, diaSemana),
      ),
    )
    .orderBy(asc(horariosBarbero.horaInicio));

  const eventos = await ejecutor
    .select({
      horaInicio: citas.horaInicio,
      horaFin: citas.horaFin,
    })
    .from(citas)
    .where(
      and(
        eq(citas.tenantId, parametros.tenantId),
        eq(citas.barberoId, parametros.barberoId),
        eq(citas.fecha, parametros.fecha),
        ne(citas.estado, 'CANCELADA'),
      ),
    )
    .orderBy(asc(citas.horaInicio));

  const intervalosOcupados = eventos.map((evento) => ({
    inicio: horaAMinutos(evento.horaInicio),
    fin: horaAMinutos(evento.horaFin),
  }));

  const ahora = new Date();
  const esHoy = parametros.fecha === formatearFechaISO(ahora);
  const minutosActuales = ahora.getHours() * 60 + ahora.getMinutes();
  const duracion = servicio.duracionMinutos;
  const slotsPorHora = new Map<string, SlotDisponibilidad>();

  for (const horario of horarios) {
    const inicioJornada = horaAMinutos(horario.horaInicio);
    const finJornada = horaAMinutos(horario.horaFin);

    for (
      let inicio = inicioJornada;
      inicio + duracion <= finJornada;
      inicio += INTERVALO_MINUTOS
    ) {
      const fin = inicio + duracion;

      if (esHoy && inicio <= minutosActuales) {
        continue;
      }

      const seSolapa = intervalosOcupados.some(
        (intervalo) => inicio < intervalo.fin && fin > intervalo.inicio,
      );

      if (seSolapa) {
        continue;
      }

      const horaInicio = minutosAHora(inicio);
      slotsPorHora.set(horaInicio, {
        horaInicio,
        horaFin: minutosAHora(fin),
      });
    }
  }

  const slots = [...slotsPorHora.values()].sort((a, b) =>
    a.horaInicio.localeCompare(b.horaInicio),
  );

  const grupos = GRUPOS_HORARIO.map((grupo) => ({
    grupo,
    slots: slots.filter(
      (slot) => clasificarGrupo(horaAMinutos(slot.horaInicio)) === grupo,
    ),
  }));

  const servicioPublico: ServicioPublico = {
    id: servicio.id,
    nombre: servicio.nombre,
    duracionMinutos: servicio.duracionMinutos,
    precioReferencial: Number(servicio.precioReferencial),
  };

  const barberoPublico: BarberoPublico = {
    id: barbero.id,
    nombreCompleto: barbero.nombreCompleto,
    fotoUrl: barbero.fotoUrl,
  };

  return {
    ok: true,
    disponibilidad: {
      fecha: parametros.fecha,
      servicio: servicioPublico,
      barbero: barberoPublico,
      duracionMinutos: duracion,
      grupos,
    },
  };
}

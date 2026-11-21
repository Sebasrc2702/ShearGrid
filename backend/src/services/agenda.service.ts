import type { PoolClient } from 'pg';
import { pool } from '../config/db';

/** Zona horaria del negocio. Colombia no tiene horario de verano, así que es siempre UTC-5. */
export const ZONA_HORARIA = 'America/Bogota';

/** Días máximos de anticipación para reservar desde la página pública. */
export const MAX_DIAS_ANTICIPACION = 90;

/** Minutos mínimos entre "ahora" y el inicio de un turno para poder reservarlo hoy. */
const MARGEN_MINUTOS_HOY = 15;

/** Cada cuántos minutos se ofrece un turno dentro de la jornada. */
const PASO_MINUTOS = 30;

/** Estados de cita que ya no ocupan la agenda. */
export const ESTADOS_QUE_LIBERAN = ['CANCELADA', 'EXPIRADA'];

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/** Fecha (YYYY-MM-DD) y minutos desde medianoche en Bogotá, sin importar la zona del servidor. */
export function ahoraEnBogota(fechaBase: Date = new Date()): { fecha: string; minutos: number } {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(fechaBase);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '00';
  return {
    fecha: `${valor('year')}-${valor('month')}-${valor('day')}`,
    minutos: Number(valor('hour')) * 60 + Number(valor('minute')),
  };
}

/** true si el texto es una fecha de calendario real en formato YYYY-MM-DD (rechaza 2026-02-31). */
export function esFechaValida(fecha: unknown): fecha is string {
  if (typeof fecha !== 'string' || !FORMATO_FECHA.test(fecha)) return false;
  const [y, m, d] = fecha.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function esHoraValida(hora: unknown): hora is string {
  return typeof hora === 'string' && FORMATO_HORA.test(hora);
}

/** Días entre dos fechas YYYY-MM-DD (positivo si `hasta` es posterior). */
export function diasEntre(desde: string, hasta: string): number {
  const aUtc = (f: string) => {
    const [y, m, d] = f.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((aUtc(hasta) - aUtc(desde)) / 86_400_000);
}

export function toMinutes(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(totalMin: number): string {
  const h = Math.floor(totalMin / 60).toString().padStart(2, '0');
  const m = (totalMin % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

/** HH:MM -> HH:MM:SS */
export function conSegundos(hora: string): string {
  return hora.length === 5 ? `${hora}:00` : hora;
}

/**
 * Valores de dia_semana que corresponden a una fecha. Lunes a sábado son 1..6; el domingo se ha
 * guardado tanto como 0 como 7, así que se aceptan los dos.
 */
export function diasSemanaPara(fecha: string): number[] {
  const [y, m, d] = fecha.split('-').map(Number);
  const dia = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dia === 0 ? [0, 7] : [dia];
}

/** Cualquier objeto con `query` (el pool o un cliente dentro de una transacción). */
export type Consultor = Pick<PoolClient, 'query'>;

export interface RangoOcupado {
  inicio: number;
  fin: number;
  tipo: 'CITA' | 'BLOQUEO';
  motivo: string;
}

export interface Jornada {
  hora_inicio: string;
  hora_fin: string;
  pausa_inicio: string | null;
  pausa_fin: string | null;
}

export interface Disponibilidad {
  jornadas: Jornada[];
  ocupados: RangoOcupado[];
  /** Horas de inicio libres (HH:MM), ordenadas. */
  disponibles: string[];
}

/**
 * Calcula las horas de inicio libres de un barbero en una fecha para un servicio de `duracion`
 * minutos. Excluye pausas de la jornada, citas activas, bloqueos y, si la fecha es hoy en Bogotá,
 * los turnos que empiezan en menos de 15 minutos.
 */
export async function calcularDisponibilidad(
  params: { barberoId: string; fecha: string; duracion: number; tenantId?: string },
  db: Consultor = pool
): Promise<Disponibilidad> {
  const { barberoId, fecha, duracion, tenantId } = params;
  const filtroTenant = tenantId ?? null;

  const { rows: jornadas } = await db.query(
    `SELECT hora_inicio::text, hora_fin::text, pausa_inicio::text, pausa_fin::text
     FROM horarios_barbero
     WHERE usuario_id = $1
       AND dia_semana = ANY($2::int[])
       AND ($3::uuid IS NULL OR tenant_id = $3::uuid)
     ORDER BY hora_inicio ASC`,
    [barberoId, diasSemanaPara(fecha), filtroTenant]
  );

  if (jornadas.length === 0) {
    return { jornadas: [], ocupados: [], disponibles: [] };
  }

  const ocupados = await buscarOcupados({ barberoId, fecha, tenantId }, db);

  const ahora = ahoraEnBogota();
  const esHoy = ahora.fecha === fecha;
  const disponibles = new Set<string>();

  for (const jornada of jornadas as Jornada[]) {
    const inicioJornada = toMinutes(jornada.hora_inicio);
    const finJornada = toMinutes(jornada.hora_fin);
    const pausa =
      jornada.pausa_inicio && jornada.pausa_fin
        ? { inicio: toMinutes(jornada.pausa_inicio), fin: toMinutes(jornada.pausa_fin) }
        : null;

    if (pausa && !ocupados.some((o) => o.inicio === pausa.inicio && o.fin === pausa.fin)) {
      ocupados.push({
        inicio: pausa.inicio,
        fin: pausa.fin,
        tipo: 'BLOQUEO',
        motivo: 'Almuerzo / Descanso de jornada',
      });
    }

    for (let inicio = inicioJornada; inicio + duracion <= finJornada; inicio += PASO_MINUTOS) {
      const fin = inicio + duracion;
      if (esHoy && inicio <= ahora.minutos + MARGEN_MINUTOS_HOY) continue;
      if (pausa && inicio < pausa.fin && fin > pausa.inicio) continue;
      if (ocupados.some((r) => inicio < r.fin && fin > r.inicio)) continue;
      disponibles.add(fromMinutes(inicio));
    }
  }

  return { jornadas: jornadas as Jornada[], ocupados, disponibles: Array.from(disponibles).sort() };
}

/** Citas activas y bloqueos de un barbero en una fecha. */
export async function buscarOcupados(
  params: { barberoId: string; fecha: string; tenantId?: string; excluirCitaId?: string },
  db: Consultor = pool
): Promise<RangoOcupado[]> {
  const { barberoId, fecha, tenantId, excluirCitaId } = params;
  const filtroTenant = tenantId ?? null;

  const [{ rows: citas }, { rows: pausas }] = await Promise.all([
    db.query(
      `SELECT hora_inicio::text, hora_fin::text,
              COALESCE(tipo_evento::text, 'CITA_CLIENTE') AS tipo_evento, notas
       FROM citas
       WHERE barbero_id = $1
         AND fecha = $2
         AND UPPER(estado) <> ALL($3::text[])
         AND ($4::uuid IS NULL OR tenant_id = $4::uuid)
         AND ($5::uuid IS NULL OR id <> $5::uuid)`,
      [barberoId, fecha, ESTADOS_QUE_LIBERAN, filtroTenant, excluirCitaId ?? null]
    ),
    db.query(
      `SELECT p.hora_inicio::text AS hora_inicio, p.hora_fin::text AS hora_fin,
              COALESCE(to_jsonb(p)->>'motivo', 'Pausa / Bloqueo') AS motivo
       FROM public.pausas_bloqueos_horario p
       WHERE p.barber_id = $1
         AND p.fecha = $2
         AND ($3::uuid IS NULL OR p.tenant_id = $3::uuid)`,
      [barberoId, fecha, filtroTenant]
    ),
  ]);

  return [
    ...citas.map((c: any): RangoOcupado => ({
      inicio: toMinutes(c.hora_inicio),
      fin: toMinutes(c.hora_fin),
      tipo: c.tipo_evento === 'BLOQUEO_MANUAL' ? 'BLOQUEO' : 'CITA',
      motivo: c.tipo_evento === 'BLOQUEO_MANUAL' ? c.notas || 'Pausa / Bloqueo' : 'Cita Cliente',
    })),
    ...pausas.map((p: any): RangoOcupado => ({
      inicio: toMinutes(p.hora_inicio),
      fin: toMinutes(p.hora_fin),
      tipo: 'BLOQUEO',
      motivo: p.motivo || 'Pausa / Bloqueo',
    })),
  ];
}

/** true si el rango [inicio, fin) choca con alguna cita activa o bloqueo del barbero ese día. */
export async function haySolape(
  params: {
    barberoId: string;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    tenantId?: string;
    excluirCitaId?: string;
  },
  db: Consultor = pool
): Promise<boolean> {
  const inicio = toMinutes(params.horaInicio);
  const fin = toMinutes(params.horaFin);
  const ocupados = await buscarOcupados(params, db);
  return ocupados.some((r) => inicio < r.fin && fin > r.inicio);
}

/**
 * Ejecuta `fn` en una transacción que tiene bloqueada la agenda del barbero en esa fecha.
 * Dos reservas simultáneas para el mismo barbero y día quedan en fila: la segunda ve la cita de
 * la primera al revisar solapes, así que no pueden quedar dos citas en el mismo turno.
 */
export async function conAgendaBloqueada<T>(
  barberoId: string,
  fecha: string,
  fn: (db: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`agenda:${barberoId}:${fecha}`]);
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** La base de datos rechazó la cita por chocar con otra (restricción de exclusión de la migración). */
export function esErrorDeSolape(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23P01';
}

/** Error de negocio con código HTTP, para que los controladores respondan sin un 500 genérico. */
export class AgendaError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'AgendaError';
  }
}

export const MENSAJE_SOLAPE =
  'El horario seleccionado ya no está disponible: choca con otra cita o con un bloqueo del barbero.';

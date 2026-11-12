/** Zona horaria del negocio (Colombia, UTC-5 todo el año). */
export const ZONA_HORARIA = 'America/Bogota';

/**
 * Fecha de hoy en Bogotá como YYYY-MM-DD.
 * No usar `new Date().toISOString()`: esa fecha es la de UTC, que en Colombia cambia de día a las 7 pm.
 */
export function hoyEnBogota(): string {
  // El formato en-CA ya es YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

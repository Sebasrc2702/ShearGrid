export function formatearFechaISO(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

export function fechaHoyISO(): string {
  return formatearFechaISO(new Date());
}

export function sumarDiasISO(fechaISO: string, dias: number): string {
  const [anio, mes, dia] = fechaISO.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia + dias));

  return [
    fecha.getUTCFullYear(),
    String(fecha.getUTCMonth() + 1).padStart(2, '0'),
    String(fecha.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

export function obtenerDiaSemana(fechaISO: string): number {
  const [anio, mes, dia] = fechaISO.split('-').map(Number);

  return new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay();
}

const DIAS_SEMANA = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

export function formatearFechaLarga(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));

  return `${DIAS_SEMANA[fecha.getUTCDay()]}, ${dia} de ${MESES[mes - 1]} de ${anio}`;
}

export function horaAMinutos(hora: string): number {
  const [horas, minutos] = hora.split(':').map(Number);

  return horas * 60 + minutos;
}

export function minutosAHora(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;

  return `${String(horas).padStart(2, '0')}:${String(resto).padStart(2, '0')}`;
}

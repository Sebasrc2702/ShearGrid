import Link from 'next/link';
import { formatearFechaLarga } from '@/shared/fechas';
import type { ReservaCreada } from '@/shared/reserva';
import {
  generarArchivoICS,
  generarEnlaceGoogleCalendar,
} from '@/shared/google-calendar';

type Props = {
  reserva: ReservaCreada;
  slug: string;
  tenantNombre: string;
  onReiniciar: () => void;
};

export function ConfirmacionReserva({
  reserva,
  slug,
  tenantNombre,
  onReiniciar,
}: Props) {
  const enlaceGoogleCalendar = generarEnlaceGoogleCalendar({
    titulo: `Cita en ${tenantNombre}: ${reserva.servicioNombre}`,
    descripcion: `Cita reservada con ${reserva.barberoNombre} en ${tenantNombre}.\nCódigo de reserva: ${reserva.tokenCancelacion}`,
    ubicacion: tenantNombre,
    fecha: reserva.fecha,
    horaInicio: reserva.horaInicio,
    horaFin: reserva.horaFin,
  });

  const descargarICS = () => {
    const contenido = generarArchivoICS({
      titulo: `Cita en ${tenantNombre}: ${reserva.servicioNombre}`,
      descripcion: `Cita con ${reserva.barberoNombre} en ${tenantNombre}. Código: ${reserva.tokenCancelacion}`,
      ubicacion: tenantNombre,
      fecha: reserva.fecha,
      horaInicio: reserva.horaInicio,
      horaFin: reserva.horaFin,
    });

    const blob = new Blob([contenido], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cita-${reserva.fecha}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <section className="grid gap-6 rounded-2xl border border-emerald-900/60 bg-emerald-950/20 p-6 sm:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
          ✓ Reserva confirmada con éxito
        </p>
        <h2 className="mt-1 text-2xl font-bold text-zinc-100">
          Tu cita en {tenantNombre} está agendada
        </h2>
        <p className="mt-2 text-sm text-zinc-400">
          Se ha enviado la confirmación con los detalles y el evento para tu calendario.
        </p>
      </div>

      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Establecimiento
          </dt>
          <dd className="mt-1 font-medium text-zinc-100">
            {tenantNombre}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Cliente
          </dt>
          <dd className="mt-1 font-medium text-zinc-100">
            {reserva.clienteNombre}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Servicio
          </dt>
          <dd className="mt-1 font-medium text-zinc-100">
            {reserva.servicioNombre}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Barbero Asignado
          </dt>
          <dd className="mt-1 font-medium text-zinc-100">
            {reserva.barberoNombre}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Fecha
          </dt>
          <dd className="mt-1 font-medium text-zinc-100">
            {formatearFechaLarga(reserva.fecha)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Horario
          </dt>
          <dd className="mt-1 font-medium text-zinc-100">
            {reserva.horaInicio} - {reserva.horaFin}
          </dd>
        </div>
      </dl>

      {/* Botones de Sincronización con Google Calendar e iCal */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-400 mb-2">
          📅 Sincronizar Cita en tus Calendarios:
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href={enlaceGoogleCalendar}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-500 shadow-md"
          >
            <span>📅</span> Agregar a Google Calendar
          </a>
          <button
            type="button"
            onClick={descargarICS}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800"
          >
            <span>📥</span> Descargar archivo .ics (Apple / Outlook)
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Código de reserva para cancelaciones
        </p>
        <code className="mt-1 block break-all font-mono text-sm text-amber-300">
          {reserva.tokenCancelacion}
        </code>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onReiniciar}
          className="rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-amber-300"
        >
          Hacer otra reserva
        </button>
        <Link
          href={`/${slug}`}
          className="rounded-xl border border-zinc-700 px-5 py-3 text-center text-sm font-semibold text-zinc-300 transition hover:border-zinc-500 hover:text-zinc-100"
        >
          Volver al portal
        </Link>
      </div>
    </section>
  );
}

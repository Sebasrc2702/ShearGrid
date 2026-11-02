import { formatearFechaLarga } from '@/shared/fechas';
import { formatearPrecio } from '@/shared/formato';
import type { BarberoPublico, ServicioPublico } from '@/shared/reserva';

type Props = {
  servicio: ServicioPublico;
  barbero: BarberoPublico;
  fecha: string;
  horaInicio?: string;
  horaFin?: string;
};

export function ResumenReserva({
  servicio,
  barbero,
  fecha,
  horaInicio,
  horaFin,
}: Props) {
  return (
    <dl className="grid gap-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-sm sm:grid-cols-2">
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Servicio
        </dt>
        <dd className="mt-1 font-medium text-zinc-100">{servicio.nombre}</dd>
        <dd className="text-zinc-400">
          {servicio.duracionMinutos} min · {formatearPrecio(servicio.precioReferencial)}
        </dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Barbero
        </dt>
        <dd className="mt-1 font-medium text-zinc-100">{barbero.nombreCompleto}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Fecha
        </dt>
        <dd className="mt-1 font-medium text-zinc-100">{formatearFechaLarga(fecha)}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Hora
        </dt>
        <dd className="mt-1 font-medium text-zinc-100">
          {horaInicio && horaFin ? `${horaInicio} - ${horaFin}` : 'Por elegir'}
        </dd>
      </div>
    </dl>
  );
}

import { formatearPrecio } from '@/shared/formato';
import type { ServicioPublico } from '@/shared/reserva';

type Props = {
  servicios: readonly ServicioPublico[];
  seleccionadoId: string | null;
  onSeleccionar: (servicio: ServicioPublico) => void;
  onContinuar: () => void;
};

export function PasoServicio({
  servicios,
  seleccionadoId,
  onSeleccionar,
  onContinuar,
}: Props) {
  return (
    <section className="grid gap-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          Paso 1
        </p>
        <h2 className="mt-1 text-2xl font-bold text-zinc-100">Elige tu servicio</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Selecciona el servicio que quieres reservar.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {servicios.map((servicio) => {
          const seleccionado = servicio.id === seleccionadoId;

          return (
            <button
              key={servicio.id}
              type="button"
              aria-pressed={seleccionado}
              onClick={() => onSeleccionar(servicio)}
              className={`rounded-2xl border p-5 text-left transition ${
                seleccionado
                  ? 'border-amber-400 bg-amber-400/10 ring-2 ring-amber-400/30'
                  : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-600'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-zinc-100">{servicio.nombre}</p>
                  <p className="mt-1 text-sm text-zinc-400">
                    {servicio.duracionMinutos} min
                  </p>
                </div>
                <span className="rounded-full bg-zinc-800 px-3 py-1 text-sm font-semibold text-amber-300">
                  {formatearPrecio(servicio.precioReferencial)}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div>
        <button
          type="button"
          onClick={onContinuar}
          disabled={!seleccionadoId}
          className="w-full rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          Continuar
        </button>
      </div>
    </section>
  );
}

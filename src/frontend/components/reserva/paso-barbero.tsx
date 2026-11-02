import type { BarberoPublico } from '@/shared/reserva';

type Props = {
  barberos: readonly BarberoPublico[];
  seleccionadoId: string | null;
  onSeleccionar: (barbero: BarberoPublico) => void;
  onVolver: () => void;
  onContinuar: () => void;
};

export function PasoBarbero({
  barberos,
  seleccionadoId,
  onSeleccionar,
  onVolver,
  onContinuar,
}: Props) {
  return (
    <section className="grid gap-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          Paso 2
        </p>
        <h2 className="mt-1 text-2xl font-bold text-zinc-100">Elige a tu barbero</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Selecciona quién te atenderá.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {barberos.map((barbero) => {
          const seleccionado = barbero.id === seleccionadoId;
          const inicial = barbero.nombreCompleto.trim().charAt(0).toUpperCase();

          return (
            <button
              key={barbero.id}
              type="button"
              aria-pressed={seleccionado}
              onClick={() => onSeleccionar(barbero)}
              className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition ${
                seleccionado
                  ? 'border-amber-400 bg-amber-400/10 ring-2 ring-amber-400/30'
                  : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-600'
              }`}
            >
              {barbero.fotoUrl ? (
                <img
                  src={barbero.fotoUrl}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-400/15 text-lg font-bold text-amber-300">
                  {inicial}
                </span>
              )}
              <span className="font-semibold text-zinc-100">
                {barbero.nombreCompleto}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onVolver}
          className="rounded-xl border border-zinc-700 bg-transparent px-5 py-3 text-sm font-semibold text-zinc-300 transition hover:border-zinc-500 hover:text-zinc-100"
        >
          Volver
        </button>
        <button
          type="button"
          onClick={onContinuar}
          disabled={!seleccionadoId}
          className="rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Continuar
        </button>
      </div>
    </section>
  );
}

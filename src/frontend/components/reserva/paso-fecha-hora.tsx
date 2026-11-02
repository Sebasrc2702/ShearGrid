'use client';

import { useState, type FormEvent } from 'react';
import { ResumenReserva } from '@/frontend/components/reserva/resumen-reserva';
import {
  ETIQUETAS_GRUPO,
  datosClienteReservaSchema,
  type BarberoPublico,
  type DatosClienteReserva,
  type DisponibilidadPublica,
  type ServicioPublico,
  type SlotDisponibilidad,
} from '@/shared/reserva';

type Props = {
  servicio: ServicioPublico;
  barbero: BarberoPublico;
  fecha: string;
  fechaMinima: string;
  fechaMaxima: string;
  disponibilidad: DisponibilidadPublica | null;
  cargando: boolean;
  errorConsulta: string | null;
  horaSeleccionada: SlotDisponibilidad | null;
  onFechaChange: (fecha: string) => void;
  onSeleccionarHora: (slot: SlotDisponibilidad) => void;
  onVolver: () => void;
  onConfirmar: (datos: DatosClienteReserva) => void;
  enviando: boolean;
  errorReserva: string | null;
};

const CLASE_INPUT =
  'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none transition focus:border-amber-400';

export function PasoFechaHora({
  servicio,
  barbero,
  fecha,
  fechaMinima,
  fechaMaxima,
  disponibilidad,
  cargando,
  errorConsulta,
  horaSeleccionada,
  onFechaChange,
  onSeleccionarHora,
  onVolver,
  onConfirmar,
  enviando,
  errorReserva,
}: Props) {
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteCorreo, setClienteCorreo] = useState('');
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

  const hayHorarios =
    disponibilidad?.grupos.some((grupo) => grupo.slots.length > 0) ?? false;

  function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const analisis = datosClienteReservaSchema.safeParse({
      clienteNombre,
      clienteTelefono,
      clienteCorreo,
    });

    if (!analisis.success) {
      setErrorFormulario(
        analisis.error.issues[0]?.message ?? 'Revisa tus datos de contacto.',
      );
      return;
    }

    setErrorFormulario(null);
    onConfirmar(analisis.data);
  }

  return (
    <section className="grid gap-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          Paso 3
        </p>
        <h2 className="mt-1 text-2xl font-bold text-zinc-100">
          Elige fecha, hora y confirma
        </h2>
        <p className="mt-2 text-sm text-zinc-400">
          Selecciona un horario disponible y déjanos tus datos de contacto.
        </p>
      </div>

      <ResumenReserva
        servicio={servicio}
        barbero={barbero}
        fecha={fecha}
        horaInicio={horaSeleccionada?.horaInicio}
        horaFin={horaSeleccionada?.horaFin}
      />

      <div className="grid gap-2">
        <label
          htmlFor="fecha-reserva"
          className="text-sm font-medium text-zinc-300"
        >
          Fecha
        </label>
        <input
          id="fecha-reserva"
          type="date"
          value={fecha}
          min={fechaMinima}
          max={fechaMaxima}
          onChange={(evento) => onFechaChange(evento.target.value)}
          className={`${CLASE_INPUT} [color-scheme:dark]`}
        />
      </div>

      <div className="grid gap-4" aria-live="polite">
        {cargando ? (
          <p className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-sm text-zinc-400">
            Consultando horarios disponibles...
          </p>
        ) : null}

        {!cargando && errorConsulta ? (
          <p
            role="alert"
            className="rounded-xl border border-red-900/60 bg-red-950/40 p-4 text-sm text-red-300"
          >
            {errorConsulta}
          </p>
        ) : null}

        {!cargando && !errorConsulta && !disponibilidad ? (
          <p className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-sm text-zinc-400">
            Elige una fecha para consultar los horarios.
          </p>
        ) : null}

        {!cargando && disponibilidad ? (
          <>
            {disponibilidad.grupos.map((grupo) => (
              <div key={grupo.grupo}>
                <h3 className="mb-2 text-sm font-semibold text-zinc-200">
                  {ETIQUETAS_GRUPO[grupo.grupo]}
                </h3>
                {grupo.slots.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {grupo.slots.map((slot) => {
                      const seleccionado =
                        horaSeleccionada?.horaInicio === slot.horaInicio;

                      return (
                        <button
                          key={slot.horaInicio}
                          type="button"
                          aria-pressed={seleccionado}
                          onClick={() => onSeleccionarHora(slot)}
                          className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                            seleccionado
                              ? 'border-amber-400 bg-amber-400 text-zinc-950'
                              : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-amber-400/70'
                          }`}
                        >
                          {slot.horaInicio}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-zinc-500">Sin horarios.</p>
                )}
              </div>
            ))}

            {!hayHorarios ? (
              <p className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-sm text-zinc-400">
                No hay horarios disponibles para esta fecha. Prueba con otro día.
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      <form onSubmit={manejarEnvio} noValidate className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <label
              htmlFor="cliente-nombre"
              className="text-sm font-medium text-zinc-300"
            >
              Nombre completo
            </label>
            <input
              id="cliente-nombre"
              name="clienteNombre"
              type="text"
              autoComplete="name"
              value={clienteNombre}
              maxLength={150}
              onChange={(evento) => setClienteNombre(evento.target.value)}
              className={CLASE_INPUT}
            />
          </div>

          <div className="grid gap-2">
            <label
              htmlFor="cliente-telefono"
              className="text-sm font-medium text-zinc-300"
            >
              Teléfono
            </label>
            <input
              id="cliente-telefono"
              name="clienteTelefono"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={clienteTelefono}
              maxLength={30}
              onChange={(evento) => setClienteTelefono(evento.target.value)}
              className={CLASE_INPUT}
            />
          </div>
        </div>

        <div className="grid gap-2">
          <label
            htmlFor="cliente-correo"
            className="text-sm font-medium text-zinc-300"
          >
            Correo electrónico (opcional)
          </label>
          <input
            id="cliente-correo"
            name="clienteCorreo"
            type="email"
            autoComplete="email"
            value={clienteCorreo}
            maxLength={254}
            onChange={(evento) => setClienteCorreo(evento.target.value)}
            className={CLASE_INPUT}
          />
        </div>

        {errorFormulario || errorReserva ? (
          <p
            role="alert"
            className="rounded-xl border border-red-900/60 bg-red-950/40 p-4 text-sm text-red-300"
          >
            {errorFormulario ?? errorReserva}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onVolver}
            className="rounded-xl border border-zinc-700 bg-transparent px-5 py-3 text-sm font-semibold text-zinc-300 transition hover:border-zinc-500 hover:text-zinc-100"
          >
            Volver
          </button>
          <button
            type="submit"
            disabled={!horaSeleccionada || enviando}
            className="rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {enviando ? 'Reservando...' : 'Confirmar reserva'}
          </button>
        </div>
      </form>
    </section>
  );
}

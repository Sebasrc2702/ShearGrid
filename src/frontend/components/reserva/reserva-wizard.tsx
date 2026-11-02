'use client';

import { useEffect, useState } from 'react';
import { crearReservaAction } from '@/backend/actions/crear-reserva.action';
import { consultarDisponibilidadAction } from '@/backend/actions/consultar-disponibilidad.action';
import { ConfirmacionReserva } from '@/frontend/components/reserva/confirmacion-reserva';
import { PasoBarbero } from '@/frontend/components/reserva/paso-barbero';
import { PasoFechaHora } from '@/frontend/components/reserva/paso-fecha-hora';
import { PasoServicio } from '@/frontend/components/reserva/paso-servicio';
import type {
  BarberoPublico,
  CatalogoPublico,
  DatosClienteReserva,
  DisponibilidadPublica,
  ReservaCreada,
  ServicioPublico,
  SlotDisponibilidad,
} from '@/shared/reserva';

type Props = {
  catalogo: CatalogoPublico;
  fechaMinima: string;
  fechaMaxima: string;
};

type Paso = 1 | 2 | 3;

const PASOS: ReadonlyArray<{ numero: Paso; etiqueta: string }> = [
  { numero: 1, etiqueta: 'Servicio' },
  { numero: 2, etiqueta: 'Barbero' },
  { numero: 3, etiqueta: 'Fecha y hora' },
];

export function ReservaWizard({ catalogo, fechaMinima, fechaMaxima }: Props) {
  const [paso, setPaso] = useState<Paso>(1);
  const [servicioSeleccionado, setServicioSeleccionado] =
    useState<ServicioPublico | null>(null);
  const [barberoSeleccionado, setBarberoSeleccionado] =
    useState<BarberoPublico | null>(null);
  const [fecha, setFecha] = useState(fechaMinima);
  const [disponibilidad, setDisponibilidad] =
    useState<DisponibilidadPublica | null>(null);
  const [horaSeleccionada, setHoraSeleccionada] =
    useState<SlotDisponibilidad | null>(null);
  const [cargando, setCargando] = useState(false);
  const [errorConsulta, setErrorConsulta] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorReserva, setErrorReserva] = useState<string | null>(null);
  const [reservaCreada, setReservaCreada] = useState<ReservaCreada | null>(null);
  const [versionDisponibilidad, setVersionDisponibilidad] = useState(0);

  useEffect(() => {
    if (paso !== 3 || !servicioSeleccionado || !barberoSeleccionado) {
      return;
    }

    let activo = true;

    setCargando(true);
    setErrorConsulta(null);
    setHoraSeleccionada(null);
    setDisponibilidad(null);

    consultarDisponibilidadAction({
      slug: catalogo.tenant.slugUrl,
      servicioId: servicioSeleccionado.id,
      barberoId: barberoSeleccionado.id,
      fecha,
    })
      .then((resultado) => {
        if (!activo) {
          return;
        }

        if (resultado.ok) {
          setDisponibilidad(resultado.disponibilidad);
        } else {
          setErrorConsulta(resultado.mensaje);
        }
      })
      .catch(() => {
        if (activo) {
          setErrorConsulta(
            'No se pudo consultar la disponibilidad. Intenta de nuevo.',
          );
        }
      })
      .finally(() => {
        if (activo) {
          setCargando(false);
        }
      });

    return () => {
      activo = false;
    };
  }, [
    paso,
    servicioSeleccionado,
    barberoSeleccionado,
    fecha,
    catalogo.tenant.slugUrl,
    versionDisponibilidad,
  ]);

  function seleccionarServicio(servicio: ServicioPublico) {
    setServicioSeleccionado(servicio);
    setBarberoSeleccionado(null);
    setHoraSeleccionada(null);
    setDisponibilidad(null);
    setErrorConsulta(null);
  }

  function seleccionarBarbero(barbero: BarberoPublico) {
    setBarberoSeleccionado(barbero);
    setHoraSeleccionada(null);
    setDisponibilidad(null);
    setErrorConsulta(null);
  }

  function cambiarFecha(nuevaFecha: string) {
    setFecha(nuevaFecha);
    setHoraSeleccionada(null);
    setErrorConsulta(null);
  }

  function reiniciar() {
    setPaso(1);
    setServicioSeleccionado(null);
    setBarberoSeleccionado(null);
    setFecha(fechaMinima);
    setDisponibilidad(null);
    setHoraSeleccionada(null);
    setCargando(false);
    setErrorConsulta(null);
    setEnviando(false);
    setErrorReserva(null);
    setReservaCreada(null);
    setVersionDisponibilidad(0);
  }

  async function confirmarReserva(datosCliente: DatosClienteReserva) {
    if (!servicioSeleccionado || !barberoSeleccionado || !horaSeleccionada) {
      setErrorReserva('Selecciona un horario disponible antes de confirmar.');
      return;
    }

    setEnviando(true);
    setErrorReserva(null);

    try {
      const resultado = await crearReservaAction({
        slug: catalogo.tenant.slugUrl,
        servicioId: servicioSeleccionado.id,
        barberoId: barberoSeleccionado.id,
        fecha,
        horaInicio: horaSeleccionada.horaInicio,
        ...datosCliente,
      });

      if (resultado.ok) {
        setReservaCreada(resultado.reserva);
      } else {
        setErrorReserva(resultado.mensaje);
        setVersionDisponibilidad((version) => version + 1);
      }
    } catch {
      setErrorReserva('No se pudo completar la reserva. Intenta de nuevo.');
      setVersionDisponibilidad((version) => version + 1);
    } finally {
      setEnviando(false);
    }
  }

  if (reservaCreada) {
    return (
      <ConfirmacionReserva
        reserva={reservaCreada}
        slug={catalogo.tenant.slugUrl}
        tenantNombre={catalogo.tenant.nombreComercial}
        onReiniciar={reiniciar}
      />
    );
  }

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-5 sm:p-8">
      <ol className="mb-8 grid grid-cols-3 gap-2">
        {PASOS.map(({ numero, etiqueta }) => {
          const actual = numero === paso;
          const completado = numero < paso;

          return (
            <li
              key={numero}
              aria-current={actual ? 'step' : undefined}
              className="flex items-center gap-2"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  actual
                    ? 'bg-amber-400 text-zinc-950'
                    : completado
                      ? 'bg-emerald-400/20 text-emerald-300'
                      : 'bg-zinc-800 text-zinc-500'
                }`}
              >
                {completado ? '✓' : numero}
              </span>
              <span
                className={`text-xs font-semibold sm:text-sm ${
                  actual ? 'text-zinc-100' : 'text-zinc-500'
                }`}
              >
                {etiqueta}
              </span>
            </li>
          );
        })}
      </ol>

      {paso === 1 ? (
        <PasoServicio
          servicios={catalogo.servicios}
          seleccionadoId={servicioSeleccionado?.id ?? null}
          onSeleccionar={seleccionarServicio}
          onContinuar={() => setPaso(2)}
        />
      ) : null}

      {paso === 2 && servicioSeleccionado ? (
        <PasoBarbero
          barberos={catalogo.barberos}
          seleccionadoId={barberoSeleccionado?.id ?? null}
          onSeleccionar={seleccionarBarbero}
          onVolver={() => setPaso(1)}
          onContinuar={() => setPaso(3)}
        />
      ) : null}

      {paso === 3 && servicioSeleccionado && barberoSeleccionado ? (
        <PasoFechaHora
          servicio={servicioSeleccionado}
          barbero={barberoSeleccionado}
          fecha={fecha}
          fechaMinima={fechaMinima}
          fechaMaxima={fechaMaxima}
          disponibilidad={disponibilidad}
          cargando={cargando}
          errorConsulta={errorConsulta}
          horaSeleccionada={horaSeleccionada}
          onFechaChange={cambiarFecha}
          onSeleccionarHora={setHoraSeleccionada}
          onVolver={() => setPaso(2)}
          onConfirmar={confirmarReserva}
          enviando={enviando}
          errorReserva={errorReserva}
        />
      ) : null}
    </div>
  );
}

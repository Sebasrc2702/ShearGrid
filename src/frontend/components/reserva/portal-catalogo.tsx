'use client';

import { useState, useTransition, useMemo } from 'react';
import Link from 'next/link';
import type {
  BarberoPublico,
  CatalogoPublico,
  DisponibilidadPublica,
  ReservaCreada,
  ServicioPublico,
  SlotDisponibilidad,
} from '@/shared/reserva';
import { consultarDisponibilidadAction } from '@/backend/actions/consultar-disponibilidad.action';
import { crearReservaAction } from '@/backend/actions/crear-reserva.action';
import { ConfirmacionReserva } from '@/frontend/components/reserva/confirmacion-reserva';
import { fechaHoyISO, formatearFechaLarga, sumarDiasISO } from '@/shared/fechas';

type Props = {
  catalogo: CatalogoPublico;
};

// Paleta de colores para los avatares monograma de servicios (estilo Weibook)
const ESTILOS_ICONOS: Record<string, { bg: string; color: string; tag: string }> = {
  CORTE: { bg: 'rgba(59, 130, 246, 0.12)', color: '#60a5fa', tag: 'CORTE' },
  BARBA: { bg: 'rgba(245, 158, 11, 0.12)', color: '#fbbf24', tag: 'BARBA' },
  TR: { bg: 'rgba(236, 72, 153, 0.12)', color: '#f472b6', tag: 'TR' },
  AC: { bg: 'rgba(249, 115, 22, 0.12)', color: '#fb923c', tag: 'AC' },
  SPA: { bg: 'rgba(16, 185, 129, 0.12)', color: '#34d399', tag: 'SPA' },
};

export function PortalCatalogoWeibook({ catalogo }: Props) {
  const { tenant, servicios, barberos } = catalogo;

  const [pestañaActiva, setPestañaActiva] = useState<'servicios' | 'equipo'>('servicios');
  const [busqueda, setBusqueda] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('TODOS');

  // Modal de Agendamiento Inmediato ("que de una vez lo pongan a agendar")
  const [modalAbierto, setModalAbierto] = useState(false);
  const [servicioActivo, setServicioActivo] = useState<ServicioPublico | null>(null);
  const [barberoActivo, setBarberoActivo] = useState<BarberoPublico | null>(null);
  const [fechaSeleccionada, setFechaSeleccionada] = useState(fechaHoyISO());
  const [horaSeleccionada, setHoraSeleccionada] = useState<SlotDisponibilidad | null>(null);

  // Datos del cliente
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteCorreo, setClienteCorreo] = useState('');

  // Estados de consulta y envío
  const [cargandoSlots, setCargandoSlots] = useState(false);
  const [disponibilidad, setDisponibilidad] = useState<DisponibilidadPublica | null>(null);
  const [errorConsulta, setErrorConsulta] = useState<string | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [reservaConfirmada, setReservaConfirmada] = useState<ReservaCreada | null>(null);
  const [isPending, startTransition] = useTransition();

  // Categorías calculadas
  const categorias = useMemo(() => {
    const list = new Set<string>();
    servicios.forEach((s) => {
      if (s.categoria) list.add(s.categoria);
      else if (s.nombre.toLowerCase().includes('barba')) list.add('Barba');
      else if (s.nombre.toLowerCase().includes('corte')) list.add('Cortes');
      else list.add('General');
    });
    return Array.from(list);
  }, [servicios]);

  // Servicios filtrados
  const serviciosFiltrados = useMemo(() => {
    return servicios.filter((s) => {
      const coincideBusqueda =
        s.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        (s.descripcion && s.descripcion.toLowerCase().includes(busqueda.toLowerCase()));

      if (!coincideBusqueda) return false;
      if (categoriaSeleccionada === 'TODOS') return true;

      if (categoriaSeleccionada === 'Barba') return s.nombre.toLowerCase().includes('barba');
      if (categoriaSeleccionada === 'Cortes') return s.nombre.toLowerCase().includes('corte');
      return s.categoria === categoriaSeleccionada;
    });
  }, [servicios, busqueda, categoriaSeleccionada]);

  // Próximos 7 días para el selector de fecha
  const diasDisponibles = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => sumarDiasISO(fechaHoyISO(), i));
  }, []);

  // Abrir modal de agendamiento con servicio preseleccionado
  const abrirAgendamiento = (servicio: ServicioPublico, barberoPredefinido?: BarberoPublico) => {
    setServicioActivo(servicio);
    setBarberoActivo(barberoPredefinido ?? barberos[0] ?? null);
    setHoraSeleccionada(null);
    setErrorEnvio(null);
    setReservaConfirmada(null);
    setModalAbierto(true);

    // Cargar disponibilidad
    consultarHorarios(servicio.id, barberoPredefinido?.id ?? barberos[0]?.id, fechaSeleccionada);
  };

  const consultarHorarios = (servId?: string, barbId?: string, fechaConsulta?: string) => {
    const sId = servId ?? servicioActivo?.id;
    const bId = barbId ?? barberoActivo?.id;
    const f = fechaConsulta ?? fechaSeleccionada;

    if (!sId || !bId) return;

    setCargandoSlots(true);
    setErrorConsulta(null);
    setHoraSeleccionada(null);

    consultarDisponibilidadAction({
      slug: tenant.slugUrl,
      servicioId: sId,
      barberoId: bId,
      fecha: f,
    })
      .then((res) => {
        if (res.ok) {
          setDisponibilidad(res.disponibilidad);
        } else {
          setErrorConsulta(res.mensaje);
        }
      })
      .catch(() => {
        setErrorConsulta('No fue posible cargar los turnos disponibles.');
      })
      .finally(() => {
        setCargandoSlots(false);
      });
  };

  const handleSeleccionarFecha = (fechaNueva: string) => {
    setFechaSeleccionada(fechaNueva);
    consultarHorarios(servicioActivo?.id, barberoActivo?.id, fechaNueva);
  };

  const handleSeleccionarBarbero = (barbero: BarberoPublico) => {
    setBarberoActivo(barbero);
    consultarHorarios(servicioActivo?.id, barbero.id, fechaSeleccionada);
  };

  const handleConfirmarCita = (e: React.FormEvent) => {
    e.preventDefault();
    if (!servicioActivo || !barberoActivo || !horaSeleccionada) return;

    setErrorEnvio(null);

    startTransition(async () => {
      const res = await crearReservaAction({
        slug: tenant.slugUrl,
        servicioId: servicioActivo.id,
        barberoId: barberoActivo.id,
        fecha: fechaSeleccionada,
        horaInicio: horaSeleccionada.horaInicio,
        clienteNombre,
        clienteTelefono,
        clienteCorreo,
      });

      if (!res.ok) {
        setErrorEnvio(res.mensaje);
        return;
      }

      setReservaConfirmada(res.reserva);
    });
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setReservaConfirmada(null);
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      {/* 1. Header estilo Weibook */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/60 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {tenant.logoUrl ? (
                <img
                  src={tenant.logoUrl}
                  alt={tenant.nombreComercial}
                  className="w-14 h-14 rounded-2xl object-cover border border-zinc-700 shadow-md"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-extrabold text-2xl flex items-center justify-center">
                  {tenant.nombreComercial.charAt(0)}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-xl md:text-2xl font-black tracking-tight text-white uppercase">
                    {tenant.nombreComercial}
                  </h1>
                  <span className="text-[11px] font-semibold tracking-wider uppercase px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                    Barbería
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 mt-1">
                  {tenant.direccion && <span>📍 {tenant.direccion}</span>}
                  <span>⏱ Abierto hoy: 09:00 - 20:00</span>
                  {tenant.telefono && <span>📞 {tenant.telefono}</span>}
                </div>
              </div>
            </div>

            <Link
              href="/login"
              className="self-start md:self-auto text-xs font-semibold px-3 py-1.5 rounded-lg border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 transition"
            >
              Acceso Personal 🔐
            </Link>
          </div>

          {/* Navegación por pestañas: Servicios y Equipo (Sin reseñas) */}
          <div className="flex items-center gap-8 mt-5 border-t border-zinc-800/60 pt-3">
            <button
              type="button"
              onClick={() => setPestañaActiva('servicios')}
              className={`text-sm font-bold pb-2 relative transition ${
                pestañaActiva === 'servicios'
                  ? 'text-white'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Servicios
              {pestañaActiva === 'servicios' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPestañaActiva('equipo')}
              className={`text-sm font-bold pb-2 relative transition ${
                pestañaActiva === 'equipo'
                  ? 'text-white'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Equipo ({barberos.length})
              {pestañaActiva === 'equipo' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* 2. Cuerpo Principal */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        {pestañaActiva === 'servicios' ? (
          <div>
            {/* Buscador & Categorías */}
            <div className="mb-8 space-y-4">
              <div className="relative max-w-md">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-sm">
                  🔍
                </span>
                <input
                  type="text"
                  placeholder="Buscar servicios..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-blue-500 transition shadow-inner"
                />
              </div>

              {/* Píldoras de Categorías */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
                <button
                  type="button"
                  onClick={() => setCategoriaSeleccionada('TODOS')}
                  className={`px-4 py-1.5 rounded-full font-bold whitespace-nowrap transition ${
                    categoriaSeleccionada === 'TODOS'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                  }`}
                >
                  Todos los servicios ({servicios.length})
                </button>
                {categorias.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoriaSeleccionada(cat)}
                    className={`px-4 py-1.5 rounded-full font-bold whitespace-nowrap transition ${
                      categoriaSeleccionada === cat
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                        : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Grilla de Tarjetas de Servicio (Estilo Weibook de la Imagen 2) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {serviciosFiltrados.map((s, idx) => {
                // Determinar monograma/estilo
                const esBarba = s.nombre.toLowerCase().includes('barba');
                const esSpa = s.nombre.toLowerCase().includes('spa') || s.nombre.toLowerCase().includes('exfolia');
                const estilo = esBarba ? ESTILOS_ICONOS.BARBA : esSpa ? ESTILOS_ICONOS.SPA : ESTILOS_ICONOS.CORTE;

                return (
                  <div
                    key={s.id}
                    className="group relative flex flex-col justify-between p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 hover:border-zinc-700 transition-all duration-200 hover:shadow-xl hover:-translate-y-0.5"
                  >
                    <div className="flex gap-4">
                      {/* Monograma visual a la izquierda estilo Weibook */}
                      <div
                        style={{ background: estilo.bg, color: estilo.color }}
                        className="w-20 h-20 shrink-0 rounded-xl flex flex-col items-center justify-center font-black text-xs tracking-wider border border-white/5"
                      >
                        <span className="text-xl mb-0.5">✂️</span>
                        <span>{estilo.tag}</span>
                      </div>

                      {/* Detalles del Servicio */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-zinc-100 text-sm md:text-base leading-snug truncate">
                            {s.nombre}
                          </h3>
                        </div>

                        {/* Precio */}
                        <div className="mt-1">
                          <span className="text-base font-extrabold text-white">
                            ${Number(s.precioReferencial).toLocaleString('es-CO')}
                          </span>
                        </div>

                        {/* Descripción breve */}
                        <p className="text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                          {s.descripcion || `Servicio profesional de ${s.nombre.toLowerCase()} realizado por barberos expertos.`}
                        </p>
                      </div>
                    </div>

                    {/* Fila Inferior: Duración y Botón Reservar directo */}
                    <div className="mt-4 pt-3 border-t border-zinc-800/60 flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-400 flex items-center gap-1">
                        ⏱ {s.duracionMinutos} min
                      </span>

                      <button
                        type="button"
                        onClick={() => abrirAgendamiento(s)}
                        className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/25 transition active:scale-95"
                      >
                        Reservar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Pestaña: Equipo de Barberos */
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {barberos.map((b) => (
              <div
                key={b.id}
                className="p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 flex flex-col items-center text-center"
              >
                {b.fotoUrl ? (
                  <img
                    src={b.fotoUrl}
                    alt={b.nombreCompleto}
                    className="w-24 h-24 rounded-full object-cover border-2 border-amber-500/40 shadow-lg mb-4"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 font-extrabold text-2xl text-white flex items-center justify-center shadow-lg mb-4">
                    {b.nombreCompleto.charAt(0)}
                  </div>
                )}
                <h3 className="font-bold text-base text-white">{b.nombreCompleto}</h3>
                <span className="text-xs text-zinc-400 mt-0.5">Barbero Profesional</span>

                <button
                  type="button"
                  onClick={() => abrirAgendamiento(servicios[0], b)}
                  className="mt-5 w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white transition border border-zinc-700"
                >
                  Reservar con {b.nombreCompleto.split(' ')[0]}
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* 3. Modal / Drawer de Agendamiento Inmediato */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#121215] border border-zinc-800 p-6 md:p-8 shadow-2xl text-zinc-100">
            {/* Cabecera del Modal */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                  Agendar Turno
                </span>
                <h2 className="text-lg md:text-xl font-black text-white mt-0.5">
                  {servicioActivo?.nombre}
                </h2>
                <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                  <span>⏱ {servicioActivo?.duracionMinutos} min</span>
                  <span>•</span>
                  <span className="text-amber-400 font-bold">
                    ${Number(servicioActivo?.precioReferencial).toLocaleString('es-CO')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarModal}
                className="w-8 h-8 rounded-full bg-zinc-800/80 text-zinc-400 hover:text-white flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {reservaConfirmada ? (
              /* Pantalla de Confirmación de Reserva */
              <div className="py-4">
                <ConfirmacionReserva
                  reserva={reservaConfirmada}
                  slug={tenant.slugUrl}
                  tenantNombre={tenant.nombreComercial}
                  onReiniciar={() => {
                    setReservaConfirmada(null);
                    setModalAbierto(false);
                  }}
                />
              </div>
            ) : (
              /* Flujo de Agendamiento */
              <form onSubmit={handleConfirmarCita} className="space-y-6 pt-5">
                {errorEnvio && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-semibold">
                    {errorEnvio}
                  </div>
                )}

                {/* 1. Selección de Barbero */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5">
                    1. Elige tu Barbero
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {barberos.map((b) => {
                      const activo = barberoActivo?.id === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleSeleccionarBarbero(b)}
                          className={`p-3 rounded-xl border text-left transition flex items-center gap-2.5 ${
                            activo
                              ? 'border-blue-500 bg-blue-500/10 ring-1 ring-blue-500'
                              : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                          }`}
                        >
                          <div className="w-8 h-8 rounded-full bg-zinc-800 text-zinc-300 font-bold text-xs flex items-center justify-center shrink-0">
                            {b.nombreCompleto.charAt(0)}
                          </div>
                          <span className="text-xs font-bold text-zinc-200 truncate">
                            {b.nombreCompleto.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Selección de Fecha (Carrusel de días) */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5">
                    2. Fecha deseada
                  </label>
                  <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
                    {diasDisponibles.map((dia) => {
                      const activo = fechaSeleccionada === dia;
                      const fechaObj = new Date(`${dia}T12:00:00`);
                      const nombreDia = fechaObj.toLocaleDateString('es-CO', { weekday: 'short' });
                      const numeroDia = fechaObj.getDate();

                      return (
                        <button
                          key={dia}
                          type="button"
                          onClick={() => handleSeleccionarFecha(dia)}
                          className={`py-2 px-3.5 rounded-xl border flex flex-col items-center justify-center shrink-0 transition ${
                            activo
                              ? 'border-blue-500 bg-blue-600 text-white font-bold shadow-md shadow-blue-600/30'
                              : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                          }`}
                        >
                          <span className="text-[10px] uppercase font-bold">{nombreDia}</span>
                          <span className="text-base font-extrabold mt-0.5">{numeroDia}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Selección de Horarios */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5">
                    3. Horas Disponibles
                  </label>

                  {cargandoSlots ? (
                    <div className="py-6 text-center text-xs text-zinc-400 animate-pulse">
                      Consultando horarios disponibles...
                    </div>
                  ) : errorConsulta ? (
                    <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-400 text-center">
                      {errorConsulta}
                    </div>
                  ) : disponibilidad && disponibilidad.grupos.length > 0 ? (
                    <div className="space-y-3">
                      {disponibilidad.grupos.map((grupo) => (
                        <div key={grupo.grupo}>
                          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1.5">
                            {grupo.grupo}
                          </span>
                          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                            {grupo.slots.map((slot) => {
                              const seleccionado = horaSeleccionada?.horaInicio === slot.horaInicio;
                              return (
                                <button
                                  key={slot.horaInicio}
                                  type="button"
                                  onClick={() => setHoraSeleccionada(slot)}
                                  className={`py-2 rounded-lg text-xs font-bold transition border ${
                                    seleccionado
                                      ? 'border-blue-500 bg-blue-600 text-white shadow-md'
                                      : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                                  }`}
                                >
                                  {slot.horaInicio}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-400 text-center">
                      No hay turnos libres para esta fecha. Prueba otro día o barbero.
                    </div>
                  )}
                </div>

                {/* 4. Datos del Cliente */}
                {horaSeleccionada && (
                  <div className="pt-4 border-t border-zinc-800 space-y-3 animate-fadeIn">
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">
                      4. Tus Datos de Contacto
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="Nombre completo *"
                        value={clienteNombre}
                        onChange={(e) => setClienteNombre(e.target.value)}
                        disabled={isPending}
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-blue-500"
                      />
                      <input
                        type="tel"
                        placeholder="Teléfono / WhatsApp *"
                        value={clienteTelefono}
                        onChange={(e) => setClienteTelefono(e.target.value)}
                        disabled={isPending}
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-blue-500"
                      />
                    </div>

                    <input
                      type="email"
                      placeholder="Correo electrónico (Para enviar la confirmación y el calendario) *"
                      value={clienteCorreo}
                      onChange={(e) => setClienteCorreo(e.target.value)}
                      disabled={isPending}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-blue-500"
                    />

                    <button
                      type="submit"
                      disabled={isPending}
                      className="w-full mt-4 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg shadow-blue-600/30 transition active:scale-[0.99] disabled:opacity-50"
                    >
                      {isPending ? 'Confirmando Reserva...' : 'Confirmar Cita Ahora →'}
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}


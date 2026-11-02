'use client';

import { useState, useTransition } from 'react';
import {
  agendarCitaBarberoAction,
  bloquearHorarioBarberoAction,
  cancelarCitaBarberoAction,
  type ResultadoAgendarBarbero,
} from '@/backend/actions/agenda-barbero.action';
import { fechaHoyISO, formatearFechaLarga, sumarDiasISO } from '@/shared/fechas';
import { generarEnlaceGoogleCalendar } from '@/shared/google-calendar';

export interface CitaAgendaFila {
  id: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  estado: string; // 'CONFIRMADA' | 'NO_CONFIRMADA' | 'CANCELADA' | 'BLOQUEO'
  clienteNombre: string | null;
  clienteTelefono: string | null;
  clienteCorreo: string | null;
  tokenCancelacion: string | null;
}

export interface ServicioOpcion {
  id: string;
  nombre: string;
  duracionMinutos: number;
  precioReferencial: number;
}

interface Props {
  citasIniciales: CitaAgendaFila[];
  serviciosDisponibles: ServicioOpcion[];
  barberoNombre: string;
  barberiaNombre: string;
  rolUsuario: string;
}

export function GestorAgenda({
  citasIniciales,
  serviciosDisponibles,
  barberoNombre,
  barberiaNombre,
  rolUsuario,
}: Props) {
  const [citas, setCitas] = useState<CitaAgendaFila[]>(citasIniciales);
  const [fechaSeleccionada, setFechaSeleccionada] = useState(fechaHoyISO());
  const [isPending, startTransition] = useTransition();

  // Modals & Panels
  const [mostrarFormAgendar, setMostrarFormAgendar] = useState(false);
  const [mostrarFormBloqueo, setMostrarFormBloqueo] = useState(false);

  // Form Agendar Cliente states
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteCorreo, setClienteCorreo] = useState('');
  const [servicioId, setServicioId] = useState(serviciosDisponibles[0]?.id ?? '');
  const [horaInicio, setHoraInicio] = useState('10:00');

  // Form Bloqueo states
  const [bloqueoHoraInicio, setBloqueoHoraInicio] = useState('13:00');
  const [bloqueoHoraFin, setBloqueoHoraFin] = useState('14:00');

  // Feedback states
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [ultimoResultadoAgendamiento, setUltimoResultadoAgendamiento] =
    useState<ResultadoAgendarBarbero | null>(null);

  // Cambiar fecha
  const cambiarFecha = (nuevaFecha: string) => {
    setFechaSeleccionada(nuevaFecha);
    // En una app completa se puede recargar con Server Action o filtrar
  };

  const citasDelDia = citas.filter((c) => c.fecha === fechaSeleccionada);

  const handleAgendarCliente = (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    setMensajeExito(null);
    setUltimoResultadoAgendamiento(null);

    startTransition(async () => {
      const res = await agendarCitaBarberoAction({
        clienteNombre,
        clienteTelefono,
        clienteCorreo,
        servicioId,
        fecha: fechaSeleccionada,
        horaInicio,
      });

      if (!res.ok) {
        setMensajeError(res.error ?? 'Ocurrió un error al agendar la cita.');
        return;
      }

      setUltimoResultadoAgendamiento(res);
      setMensajeExito(res.mensaje ?? 'Horario bloqueado con éxito.');

      // Calcular horaFin aproximada para render local inmediato
      const serv = serviciosDisponibles.find((s) => s.id === servicioId);
      const dur = serv?.duracionMinutos ?? 30;
      const [h, m] = horaInicio.split(':').map(Number);
      const totalMin = h * 60 + m + dur;
      const hFin = String(Math.floor(totalMin / 60)).padStart(2, '0');
      const mFin = String(totalMin % 60).padStart(2, '0');

      setCitas((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          fecha: fechaSeleccionada,
          horaInicio,
          horaFin: `${hFin}:${mFin}`,
          estado: 'CONFIRMADA',
          clienteNombre,
          clienteTelefono,
          clienteCorreo,
          tokenCancelacion: crypto.randomUUID(),
        },
      ]);

      // Resetear campos
      setClienteNombre('');
      setClienteTelefono('');
      setClienteCorreo('');
      setMostrarFormAgendar(false);
    });
  };

  const handleBloqueoManual = (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    setMensajeExito(null);

    startTransition(async () => {
      const res = await bloquearHorarioBarberoAction({
        fecha: fechaSeleccionada,
        horaInicio: bloqueoHoraInicio,
        horaFin: bloqueoHoraFin,
      });

      if (!res.ok) {
        setMensajeError(res.error ?? 'Ocurrió un error al agendar la cita.');
        return;
      }

      setMensajeExito(res.mensaje ?? 'Horario bloqueado con éxito.');
      setCitas((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          fecha: fechaSeleccionada,
          horaInicio: bloqueoHoraInicio,
          horaFin: bloqueoHoraFin,
          estado: 'BLOQUEO',
          clienteNombre: null,
          clienteTelefono: null,
          clienteCorreo: null,
          tokenCancelacion: null,
        },
      ]);
      setMostrarFormBloqueo(false);
    });
  };

  const handleCancelar = (id: string, estado: string) => {
    const desc = estado !== 'BLOQUEO' ? 'esta cita de cliente' : 'este bloqueo';
    if (!window.confirm(`¿Deseas cancelar y liberar ${desc}?`)) return;

    setMensajeError(null);
    setMensajeExito(null);

    startTransition(async () => {
      const res = await cancelarCitaBarberoAction(id);
      if (!res.ok) {
        setMensajeError(res.error ?? 'Ocurrió un error al agendar la cita.');
        return;
      }
      setCitas((prev) => prev.filter((c) => c.id !== id));
      setMensajeExito(res.mensaje ?? 'Horario bloqueado con éxito.');
    });
  };

  return (
    <div>
      {/* Alerta de Éxito con Botón directo a Google Calendar */}
      {mensajeExito && (
        <div
          role="status"
          className="tarjeta-premium"
          style={{
            borderLeft: '4px solid #10b981',
            marginBottom: '1.75rem',
            padding: '1.25rem 1.5rem',
            background: 'rgba(16, 185, 129, 0.08)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
            <div>
              <div style={{ fontWeight: 700, color: '#34d399', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>✓</span> {mensajeExito}
              </div>
              {ultimoResultadoAgendamiento && ultimoResultadoAgendamiento.ok && (
                <div style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                  <a
                    href={ultimoResultadoAgendamiento.enlaceGoogleCalendarBarbero}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="boton-primario"
                    style={{
                      padding: '0.55rem 1rem',
                      fontSize: '0.85rem',
                      background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                      boxShadow: '0 4px 14px rgba(59, 130, 246, 0.35)',
                    }}
                  >
                    <span>📅</span> Añadir a mi Google Calendar (Barbero)
                  </a>
                  <a
                    href={ultimoResultadoAgendamiento.enlaceGoogleCalendarCliente}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="boton-secundario"
                    style={{ padding: '0.55rem 1rem', fontSize: '0.85rem' }}
                  >
                    <span>🔗</span> Enlace Google Calendar (Cliente)
                  </a>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setMensajeExito(null);
                setUltimoResultadoAgendamiento(null);
              }}
              style={{ background: 'transparent', border: 0, color: 'var(--texto-suave)', fontSize: '1.25rem' }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {mensajeError && (
        <div
          role="alert"
          style={{
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#fca5a5',
            padding: '1rem 1.25rem',
            borderRadius: '12px',
            marginBottom: '1.5rem',
            fontSize: '0.9rem',
          }}
        >
          {mensajeError}
        </div>
      )}

      {/* Selector de Fecha & Barra de Control */}
      <div
        className="tarjeta-premium"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '2rem',
          padding: '1.25rem 1.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => cambiarFecha(sumarDiasISO(fechaSeleccionada, -1))}
            className="boton-secundario"
            style={{ padding: '0.45rem 0.8rem', fontSize: '0.85rem' }}
          >
            ← Día anterior
          </button>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.05rem', fontWeight: 800 }}>
              {formatearFechaLarga(fechaSeleccionada)}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--texto-apagado)' }}>
              {fechaSeleccionada === fechaHoyISO() ? '• Hoy' : fechaSeleccionada}
            </div>
          </div>
          <button
            type="button"
            onClick={() => cambiarFecha(sumarDiasISO(fechaSeleccionada, 1))}
            className="boton-secundario"
            style={{ padding: '0.45rem 0.8rem', fontSize: '0.85rem' }}
          >
            Día siguiente →
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => {
              setMostrarFormAgendar(true);
              setMostrarFormBloqueo(false);
            }}
            className="boton-primario"
            style={{ padding: '0.65rem 1.2rem', fontSize: '0.9rem' }}
          >
            <span>+</span> Agendar Cliente (Google Calendar)
          </button>
          <button
            type="button"
            onClick={() => {
              setMostrarFormBloqueo(true);
              setMostrarFormAgendar(false);
            }}
            className="boton-secundario"
            style={{ padding: '0.65rem 1.1rem', fontSize: '0.9rem' }}
          >
            <span>🔒</span> Bloquear Horario
          </button>
        </div>
      </div>

      {/* FORMULARIO: Agendamiento de Cliente Directo (con Google Calendar & Correo) */}
      {mostrarFormAgendar && (
        <section
          className="tarjeta-premium"
          style={{
            borderLeft: '4px solid var(--acento)',
            marginBottom: '2rem',
            padding: '2rem',
            background: 'linear-gradient(180deg, rgba(30, 26, 18, 0.9) 0%, rgba(20, 20, 24, 0.95) 100%)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--acento)', textTransform: 'uppercase' }}>
                Formulario de Agendamiento
              </span>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0.2rem 0 0 0' }}>
                Agendar Cliente en Agenda & Google Calendar
              </h2>
              <p style={{ color: 'var(--texto-suave)', fontSize: '0.875rem', margin: '0.2rem 0 0 0' }}>
                El turno se apartará atómicamente, se enviará la confirmación por correo al cliente y se generará el evento para Google Calendar.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMostrarFormAgendar(false)}
              style={{ background: 'transparent', border: 0, color: 'var(--texto-suave)', fontSize: '1.5rem' }}
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleAgendarCliente} className="formulario" style={{ maxWidth: '100%' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <label>
                <span>Nombre completo del Cliente *</span>
                <input
                  type="text"
                  placeholder="Ej. Juan Pérez"
                  value={clienteNombre}
                  onChange={(e) => setClienteNombre(e.target.value)}
                  disabled={isPending}
                  required
                />
              </label>

              <label>
                <span>Teléfono de contacto *</span>
                <input
                  type="tel"
                  placeholder="+57 300 123 4567"
                  value={clienteTelefono}
                  onChange={(e) => setClienteTelefono(e.target.value)}
                  disabled={isPending}
                  required
                />
              </label>

              <label>
                <span>Correo del Cliente (Para confirmación y Google Calendar) *</span>
                <input
                  type="email"
                  placeholder="juan.perez@ejemplo.com"
                  value={clienteCorreo}
                  onChange={(e) => setClienteCorreo(e.target.value)}
                  disabled={isPending}
                  required
                />
              </label>

              <label>
                <span>Servicio a Realizar *</span>
                <select
                  value={servicioId}
                  onChange={(e) => setServicioId(e.target.value)}
                  disabled={isPending}
                  required
                >
                  {serviciosDisponibles.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre} ({s.duracionMinutos} min - ${Number(s.precioReferencial).toLocaleString('es-CO')})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Fecha *</span>
                <input
                  type="date"
                  value={fechaSeleccionada}
                  onChange={(e) => setFechaSeleccionada(e.target.value)}
                  disabled={isPending}
                  required
                />
              </label>

              <label>
                <span>Hora de Inicio *</span>
                <input
                  type="time"
                  value={horaInicio}
                  onChange={(e) => setHoraInicio(e.target.value)}
                  disabled={isPending}
                  required
                />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem', borderTop: '1px solid var(--borde)', paddingTop: '1rem' }}>
              <button
                type="button"
                onClick={() => setMostrarFormAgendar(false)}
                disabled={isPending}
                className="boton-secundario"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="boton-primario"
                style={{ padding: '0.75rem 1.5rem' }}
              >
                {isPending ? 'Agendando y Sincronizando...' : 'Confirmar Cita & Notificar 📅'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* FORMULARIO: Bloqueo Manual (Almuerzo / Descanso) */}
      {mostrarFormBloqueo && (
        <section
          className="tarjeta-premium"
          style={{
            borderLeft: '4px solid #64748b',
            marginBottom: '2rem',
            padding: '2rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
                Bloqueo de Jornada
              </span>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0.2rem 0 0 0' }}>
                Bloquear Rango de Tiempo (Almuerzo / Personal)
              </h2>
              <p style={{ color: 'var(--texto-suave)', fontSize: '0.875rem', margin: '0.2rem 0 0 0' }}>
                Este espacio quedará bloqueado y no estará disponible para reservas en la web pública.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMostrarFormBloqueo(false)}
              style={{ background: 'transparent', border: 0, color: 'var(--texto-suave)', fontSize: '1.5rem' }}
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleBloqueoManual} className="formulario" style={{ maxWidth: '100%' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <label>
                <span>Hora de Inicio</span>
                <input
                  type="time"
                  value={bloqueoHoraInicio}
                  onChange={(e) => setBloqueoHoraInicio(e.target.value)}
                  disabled={isPending}
                  required
                />
              </label>

              <label>
                <span>Hora de Fin</span>
                <input
                  type="time"
                  value={bloqueoHoraFin}
                  onChange={(e) => setBloqueoHoraFin(e.target.value)}
                  disabled={isPending}
                  required
                />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
              <button
                type="button"
                onClick={() => setMostrarFormBloqueo(false)}
                className="boton-secundario"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="boton-primario"
                style={{ background: '#475569', color: '#ffffff' }}
              >
                {isPending ? 'Guardando...' : 'Guardar Bloqueo'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Lista Cronológica de Citas del Día */}
      <section className="tarjeta-premium">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0 }}>
              Turnos del Día ({citasDelDia.length})
            </h2>
            <p style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', margin: '0.2rem 0 0 0' }}>
              Barbero: <strong>{barberoNombre}</strong> • {barberiaNombre}
            </p>
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--texto-apagado)' }}>
            Sincronización en tiempo real
          </span>
        </div>

        {citasDelDia.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--texto-suave)' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>☕</div>
            <div style={{ fontWeight: 600, fontSize: '1.1rem', color: 'var(--texto)' }}>
              No hay citas ni bloqueos programados para esta fecha
            </div>
            <p style={{ fontSize: '0.875rem', maxWidth: '400px', margin: '0.4rem auto 1.25rem auto' }}>
              Puedes agendar a un cliente que llegue a la barbería o bloquear un espacio para tu almuerzo.
            </p>
            <button
              type="button"
              onClick={() => setMostrarFormAgendar(true)}
              className="boton-primario"
              style={{ fontSize: '0.875rem' }}
            >
              Agendar Cliente Ahora
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {citasDelDia.map((cita) => {
              const esCita = cita.estado !== 'BLOQUEO';

              // Enlace Google Calendar para el barbero
              const linkGCalBarbero = esCita
                ? generarEnlaceGoogleCalendar({
                    titulo: `Cita: ${cita.clienteNombre ?? 'Cliente'} (${cita.horaInicio} - ${cita.horaFin})`,
                    descripcion: `Cliente: ${cita.clienteNombre}\nTeléfono: ${cita.clienteTelefono}\nCorreo: ${cita.clienteCorreo}\nBarbería: ${barberiaNombre}`,
                    ubicacion: barberiaNombre,
                    fecha: cita.fecha,
                    horaInicio: cita.horaInicio,
                    horaFin: cita.horaFin,
                  })
                : null;

              return (
                <div
                  key={cita.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: esCita
                      ? 'rgba(255, 255, 255, 0.03)'
                      : 'rgba(100, 116, 139, 0.08)',
                    border: `1px solid ${esCita ? 'var(--borde)' : 'rgba(100, 116, 139, 0.3)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                    <div
                      style={{
                        padding: '0.5rem 0.75rem',
                        borderRadius: '8px',
                        background: esCita ? 'var(--acento-suave)' : 'rgba(100, 116, 139, 0.2)',
                        border: `1px solid ${esCita ? 'var(--acento-borde)' : 'rgba(100, 116, 139, 0.3)'}`,
                        textAlign: 'center',
                        minWidth: '100px',
                      }}
                    >
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: esCita ? 'var(--acento-brillante)' : '#94a3b8' }}>
                        {cita.horaInicio}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--texto-apagado)' }}>
                        hasta {cita.horaFin}
                      </div>
                    </div>

                    <div>
                      {esCita ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                              {cita.clienteNombre}
                            </span>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                background: 'rgba(59, 130, 246, 0.15)',
                                color: '#60a5fa',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '4px',
                              }}
                            >
                              Cita Confirmada
                            </span>
                          </div>
                          <div style={{ fontSize: '0.85rem', color: 'var(--texto-suave)', marginTop: '0.2rem' }}>
                            📞 {cita.clienteTelefono} • ✉️ {cita.clienteCorreo}
                          </div>
                        </>
                      ) : (
                        <div>
                          <span style={{ fontWeight: 700, fontSize: '1rem', color: '#94a3b8' }}>
                            🔒 Bloqueo de Horario (Pausa / Personal)
                          </span>
                          <div style={{ fontSize: '0.8rem', color: 'var(--texto-apagado)', marginTop: '0.15rem' }}>
                            No disponible para reservas web
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    {linkGCalBarbero && (
                      <a
                        href={linkGCalBarbero}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          padding: '0.45rem 0.8rem',
                          borderRadius: '8px',
                          background: 'rgba(59, 130, 246, 0.15)',
                          border: '1px solid rgba(59, 130, 246, 0.35)',
                          color: '#60a5fa',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        <span>📅</span> Google Calendar
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCancelar(cita.id, cita.estado)}
                      disabled={isPending}
                      style={{
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        padding: '0.45rem 0.75rem',
                        borderRadius: '8px',
                        background: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        color: '#f87171',
                      }}
                    >
                      Liberar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

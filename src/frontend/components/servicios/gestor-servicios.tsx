'use client';

import { useState, useTransition } from 'react';
import {
  actualizarServicioAction,
  crearServicioAction,
  eliminarServicioAction,
} from '@/backend/actions/servicios.action';

export interface ServicioFila {
  id: string;
  nombre: string;
  duracionMinutos: number;
  precioReferencial: string | number;
}

interface Props {
  serviciosIniciales: ServicioFila[];
  nombreBarberia: string;
  slugBarberia?: string;
}

const PLANTILLAS_RAPIDAS = [
  { nombre: 'Corte Clásico', duracionMinutos: 30, precioReferencial: 25000 },
  { nombre: 'Corte Degradado / Fade', duracionMinutos: 40, precioReferencial: 30000 },
  { nombre: 'Corte + Barba Premium', duracionMinutos: 45, precioReferencial: 40000 },
  { nombre: 'Arreglo & Perfilado de Barba', duracionMinutos: 25, precioReferencial: 20000 },
  { nombre: 'Lavado, Exfoliación & Masaje', duracionMinutos: 20, precioReferencial: 18000 },
  { nombre: 'Corte Infantil (Niños)', duracionMinutos: 30, precioReferencial: 22000 },
];

export function GestorServicios({
  serviciosIniciales,
  nombreBarberia,
  slugBarberia,
}: Props) {
  const [servicios, setServicios] = useState<ServicioFila[]>(serviciosIniciales);
  const [isPending, startTransition] = useTransition();
  const [modalAbierto, setModalAbierto] = useState(false);
  const [servicioEnEdicion, setServicioEnEdicion] = useState<ServicioFila | null>(null);

  // Form states
  const [nombre, setNombre] = useState('');
  const [duracionMinutos, setDuracionMinutos] = useState(30);
  const [precioReferencial, setPrecioReferencial] = useState(25000);

  // Feedback states
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const abrirModalCrear = () => {
    setServicioEnEdicion(null);
    setNombre('');
    setDuracionMinutos(30);
    setPrecioReferencial(25000);
    setMensajeError(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (servicio: ServicioFila) => {
    setServicioEnEdicion(servicio);
    setNombre(servicio.nombre);
    setDuracionMinutos(servicio.duracionMinutos);
    setPrecioReferencial(Number(servicio.precioReferencial));
    setMensajeError(null);
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setServicioEnEdicion(null);
    setMensajeError(null);
  };

  const aplicarPlantilla = (plantilla: typeof PLANTILLAS_RAPIDAS[number]) => {
    setNombre(plantilla.nombre);
    setDuracionMinutos(plantilla.duracionMinutos);
    setPrecioReferencial(plantilla.precioReferencial);
  };

  const handleGuardar = (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    setMensajeExito(null);

    startTransition(async () => {
      try {
        if (servicioEnEdicion) {
          // Actualización
          const res = await actualizarServicioAction({
            id: servicioEnEdicion.id,
            nombre,
            duracionMinutos,
            precioReferencial,
          });

          if (!res.ok) {
            setMensajeError(res.error);
            return;
          }

          setServicios((prev) =>
            prev.map((s) =>
              s.id === servicioEnEdicion.id
                ? { ...s, nombre, duracionMinutos, precioReferencial }
                : s,
            ),
          );
          setMensajeExito(res.mensaje);
          cerrarModal();
        } else {
          // Creación
          const res = await crearServicioAction({
            nombre,
            duracionMinutos,
            precioReferencial,
          });

          if (!res.ok) {
            setMensajeError(res.error);
            return;
          }

          setServicios((prev) => [
            ...prev,
            {
              id: res.id ?? crypto.randomUUID(),
              nombre,
              duracionMinutos,
              precioReferencial,
            },
          ]);
          setMensajeExito(res.mensaje);
          cerrarModal();
        }
      } catch (err) {
        setMensajeError(
          err instanceof Error
            ? err.message
            : 'Ocurrió un error inesperado al procesar el servicio.',
        );
      }
    });
  };

  const handleEliminar = (id: string, nombreServicio: string) => {
    const confirmado = window.confirm(
      `¿Estás seguro de que deseas eliminar el servicio "${nombreServicio}"? Los clientes ya no podrán seleccionarlo.`,
    );

    if (!confirmado) return;

    setMensajeError(null);
    setMensajeExito(null);

    startTransition(async () => {
      const res = await eliminarServicioAction(id);
      if (!res.ok) {
        setMensajeError(res.error);
        return;
      }

      setServicios((prev) => prev.filter((s) => s.id !== id));
      setMensajeExito(res.mensaje);
    });
  };

  return (
    <div>
      {/* Alertas de Notificación */}
      {mensajeExito && (
        <div
          role="status"
          style={{
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.4)',
            color: '#6ee7b7',
            padding: '1rem 1.25rem',
            borderRadius: '12px',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.9rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>✓</span>
            <span>{mensajeExito}</span>
          </div>
          <button
            type="button"
            onClick={() => setMensajeExito(null)}
            style={{ background: 'transparent', border: 0, color: '#6ee7b7', fontSize: '1.1rem' }}
          >
            ×
          </button>
        </div>
      )}

      {mensajeError && !modalAbierto && (
        <div
          role="alert"
          style={{
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#fca5a5',
            padding: '1rem 1.25rem',
            borderRadius: '12px',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.9rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>⚠</span>
            <span>{mensajeError}</span>
          </div>
          <button
            type="button"
            onClick={() => setMensajeError(null)}
            style={{ background: 'transparent', border: 0, color: '#fca5a5', fontSize: '1.1rem' }}
          >
            ×
          </button>
        </div>
      )}

      {/* Cabecera de Acciones */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0 }}>
            Catálogo Activo ({servicios.length} servicios)
          </h2>
          <p style={{ color: 'var(--texto-suave)', fontSize: '0.875rem', margin: '0.25rem 0 0 0' }}>
            Los servicios parametrizados aquí se reflejan al instante en tu portal público{' '}
            {slugBarberia && (
              <a
                href={`/${slugBarberia}`}
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--acento)', fontWeight: 600 }}
              >
                /{slugBarberia} ↗
              </a>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={abrirModalCrear}
          className="boton-primario"
          style={{ padding: '0.75rem 1.35rem', borderRadius: '10px' }}
        >
          <span>+</span> Agregar Nuevo Servicio
        </button>
      </div>

      {/* Grilla de Servicios Parametrizados */}
      {servicios.length === 0 ? (
        <div
          className="tarjeta-premium"
          style={{ textAlign: 'center', padding: '3.5rem 2rem' }}
        >
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✂️</div>
          <h3 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '0.5rem' }}>
            Aún no has configurado servicios
          </h3>
          <p style={{ color: 'var(--texto-suave)', maxWidth: '440px', margin: '0 auto 1.5rem auto', fontSize: '0.9rem' }}>
            Tus clientes necesitan al menos un servicio activo para poder agendar turnos en tu barbería.
          </p>
          <button
            type="button"
            onClick={abrirModalCrear}
            className="boton-primario"
          >
            Configurar Primer Servicio
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gap: '1.25rem',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
          }}
        >
          {servicios.map((s) => (
            <div
              key={s.id}
              className="tarjeta-premium"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '1.5rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                    {s.nombre}
                  </h3>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: 'var(--acento-brillante)',
                      background: 'rgba(245, 158, 11, 0.1)',
                      border: '1px solid rgba(245, 158, 11, 0.25)',
                      padding: '0.2rem 0.55rem',
                      borderRadius: '6px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ⏱ {s.duracionMinutos} min
                  </span>
                </div>

                <div style={{ marginBottom: '1.25rem' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--texto-apagado)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Precio Referencial
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f4f4f5', marginTop: '0.15rem' }}>
                    ${Number(s.precioReferencial).toLocaleString('es-CO')} <span style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', fontWeight: 500 }}>COP</span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: '0.6rem',
                  paddingTop: '1rem',
                  borderTop: '1px solid var(--borde)',
                }}
              >
                <button
                  type="button"
                  onClick={() => abrirModalEditar(s)}
                  disabled={isPending}
                  style={{
                    flex: 1,
                    padding: '0.55rem',
                    borderRadius: '8px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--borde)',
                    color: 'var(--texto)',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                  }}
                >
                  ✎ Editar
                </button>
                <button
                  type="button"
                  onClick={() => handleEliminar(s.id, s.nombre)}
                  disabled={isPending}
                  style={{
                    padding: '0.55rem 0.85rem',
                    borderRadius: '8px',
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    color: '#f87171',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                  }}
                >
                  🗑 Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Creación / Edición de Servicio */}
      {modalAbierto && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1rem',
          }}
        >
          <div
            className="tarjeta-premium"
            style={{
              width: '100%',
              maxWidth: '520px',
              padding: '2rem',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div>
                <h3 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0 }}>
                  {servicioEnEdicion ? 'Editar Servicio' : 'Nuevo Servicio'}
                </h3>
                <p style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', margin: '0.2rem 0 0 0' }}>
                  {nombreBarberia}
                </p>
              </div>
              <button
                type="button"
                onClick={cerrarModal}
                disabled={isPending}
                style={{
                  background: 'transparent',
                  border: 0,
                  color: 'var(--texto-suave)',
                  fontSize: '1.5rem',
                  lineHeight: 1,
                  padding: '0.25rem',
                }}
              >
                ✕
              </button>
            </div>

            {mensajeError && (
              <div
                role="alert"
                style={{
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  color: '#fca5a5',
                  padding: '0.75rem 1rem',
                  borderRadius: '8px',
                  marginBottom: '1.25rem',
                  fontSize: '0.85rem',
                }}
              >
                {mensajeError}
              </div>
            )}

            {/* Plantillas rápidas para rellenar al crear */}
            {!servicioEnEdicion && (
              <div style={{ marginBottom: '1.5rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--texto-apagado)', display: 'block', marginBottom: '0.5rem' }}>
                  Plantillas Rápidas (1-Clic):
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {PLANTILLAS_RAPIDAS.map((p) => (
                    <button
                      key={p.nombre}
                      type="button"
                      onClick={() => aplicarPlantilla(p)}
                      disabled={isPending}
                      style={{
                        fontSize: '0.75rem',
                        padding: '0.35rem 0.65rem',
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid var(--borde)',
                        color: 'var(--texto)',
                        borderRadius: '6px',
                      }}
                    >
                      {p.nombre}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleGuardar} className="formulario" style={{ maxWidth: '100%' }}>
              <label>
                <span>Nombre del Servicio *</span>
                <input
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Corte Clásico + Barba"
                  disabled={isPending}
                  required
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <label>
                  <span>Duración (Minutos) *</span>
                  <input
                    type="number"
                    min="5"
                    max="720"
                    step="5"
                    value={duracionMinutos}
                    onChange={(e) => setDuracionMinutos(Number(e.target.value))}
                    disabled={isPending}
                    required
                  />
                  <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.3rem' }}>
                    {[15, 30, 45, 60].map((min) => (
                      <button
                        key={min}
                        type="button"
                        onClick={() => setDuracionMinutos(min)}
                        style={{
                          fontSize: '0.7rem',
                          padding: '0.2rem 0.45rem',
                          borderRadius: '4px',
                          border: '1px solid var(--borde)',
                          background: duracionMinutos === min ? 'var(--acento)' : 'transparent',
                          color: duracionMinutos === min ? '#09090b' : 'var(--texto-suave)',
                          fontWeight: 600,
                        }}
                      >
                        {min}m
                      </button>
                    ))}
                  </div>
                </label>

                <label>
                  <span>Precio Referencial (COP) *</span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={precioReferencial}
                    onChange={(e) => setPrecioReferencial(Number(e.target.value))}
                    disabled={isPending}
                    required
                  />
                  <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.3rem' }}>
                    {[20000, 30000, 40000].map((precio) => (
                      <button
                        key={precio}
                        type="button"
                        onClick={() => setPrecioReferencial(precio)}
                        style={{
                          fontSize: '0.7rem',
                          padding: '0.2rem 0.45rem',
                          borderRadius: '4px',
                          border: '1px solid var(--borde)',
                          background: precioReferencial === precio ? 'var(--acento)' : 'transparent',
                          color: precioReferencial === precio ? '#09090b' : 'var(--texto-suave)',
                          fontWeight: 600,
                        }}
                      >
                        ${precio / 1000}k
                      </button>
                    ))}
                  </div>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--borde)' }}>
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={isPending}
                  className="boton-secundario"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="boton-primario"
                >
                  {isPending ? 'Guardando...' : servicioEnEdicion ? 'Actualizar Servicio' : 'Crear Servicio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


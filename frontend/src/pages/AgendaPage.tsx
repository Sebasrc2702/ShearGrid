import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../services/api';
import { hoyEnBogota } from '../utils/fecha';
import { Cita, Usuario } from '../types';
import {
  Calendar as CalendarIcon,
  Clock,
  Plus,
  CheckCircle,
  XCircle,
  Trash2,
  User,
  Users,
  Scissors,
  Phone,
  Mail,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';
import { crearEnlaceWhatsApp, mensajeCita } from '../utils/whatsapp';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isBarberUser } from '../utils/roles';
import { useRubroConfig } from '../utils/rubro';

export const AgendaPage: React.FC = () => {
  const { currentUser, refreshUser } = useAuth();
  const isBarberRole = isBarberUser(currentUser);
  const { rubro } = useRubroConfig(currentUser?.tenant_id);
  const profSing = rubro.profesionalSingular || 'Especialista';
  const profPlur = rubro.profesionalPlural || 'Especialistas';

  const [citas, setCitas] = useState<Cita[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [negocioNombre, setNegocioNombre] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [selectedFecha, setSelectedFecha] = useState<string>(() => {
    return hoyEnBogota();
  });
  const [selectedBarberoId, setSelectedBarberoId] = useState<string>(() =>
    isBarberRole && currentUser?.id ? String(currentUser.id) : 'TODOS'
  );
  const [selectedEstado, setSelectedEstado] = useState<string>('TODOS');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('google_connected') === 'true') {
      setSuccessMsg(
        '¡Tu cuenta de Google Calendar se vinculó exitosamente! Las citas confirmadas se sincronizarán automáticamente.'
      );
      refreshUser();
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (params.get('google_error')) {
      setErrorMsg(
        `No se pudo vincular la cuenta con Google Calendar: ${params.get('google_error')}`
      );
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // El backend arma la URL de Google para el usuario de la sesión; aquí solo se redirige a ella
  const handleConnectGoogleCalendar = async () => {
    try {
      window.location.href = await api.getGoogleAuthUrl('/agenda');
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo iniciar la vinculación con Google Calendar');
    }
  };

  useEffect(() => {
    if (isBarberRole && currentUser?.id) {
      setSelectedBarberoId(String(currentUser.id));
    }
  }, [isBarberRole, currentUser?.id]);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [citasRes, negocioRes] = await Promise.all([
        api.getCitas({
          fecha: selectedFecha,
          ...(isBarberRole && currentUser?.id ? { barbero_id: String(currentUser.id) } : {}),
        }),
        api.getNegocio().catch(() => ({ barberos: [] as Usuario[], data: null })),
      ]);
      setNegocioNombre(negocioRes.data?.nombre_comercial || '');

      const rawCitas = citasRes.data || [];
      const citasVisibles =
        isBarberRole && currentUser?.id
          ? rawCitas.filter((c) => String(c.barbero_id) === String(currentUser.id))
          : rawCitas;

      const rawBarberos = (negocioRes.barberos || []).filter(
        (b) => (b.rol || b.rol_nombre || '').toUpperCase() !== 'SUPERADMIN'
      );
      const barberosVisibles =
        isBarberRole && currentUser?.id
          ? rawBarberos.filter((b) => String(b.id) === String(currentUser.id))
          : rawBarberos;

      setCitas(citasVisibles);
      setBarberos(barberosVisibles);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al cargar la agenda operativa');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedFecha]);

  // Construir lista dinámica de especialistas activos del tenant (y cualquiera presente en las citas del día)
  const barberosTabs = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of barberos) {
      if (b.id) {
        map.set(String(b.id), b.nombre_completo || b.nombre || profSing);
      }
    }
    for (const c of citas) {
      if (c.barbero_id && !map.has(String(c.barbero_id))) {
        map.set(String(c.barbero_id), c.barbero_nombre || profSing);
      }
    }
    return Array.from(map.entries()).map(([id, nombre]) => ({
      id,
      nombre,
      count: citas.filter((c) => String(c.barbero_id) === id).length,
    }));
  }, [barberos, citas, profSing]);

  const handleStatusChange = async (id: string, nuevoEstado: string) => {
    try {
      await api.updateCitaEstado(id, nuevoEstado);
      setSuccessMsg(`Estado actualizado a ${nuevoEstado}.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo actualizar el estado de la cita');
    }
  };

  const handleDelete = async (id: string, cliente: string) => {
    if (!window.confirm(`¿Desea retirar esta entrada de ${cliente || 'este turno'} de la agenda?`))
      return;
    try {
      await api.deleteCita(id);
      setSuccessMsg('Entrada retirada de la agenda exitosamente.');
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al retirar la cita');
    }
  };

  // Filtrado combinado reactivo: Barbero Seleccionado + Estado + Fecha (citas cargadas del día)
  const filteredCitas = useMemo(() => {
    return citas.filter((c) => {
      const matchBarbero =
        selectedBarberoId === 'TODOS' || String(c.barbero_id) === String(selectedBarberoId);

      const matchEstado =
        selectedEstado === 'TODOS' ||
        (c.estado || '').toUpperCase() === selectedEstado.toUpperCase();

      return matchBarbero && matchEstado;
    });
  }, [citas, selectedBarberoId, selectedEstado]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Agenda de Turnos</h2>
          <p style={styles.subtitle}>
            Módulo Operaciones & Agenda &bull; Turnos diarios por profesional y seguimiento en tiempo real
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {!isBarberRole && (
            <button
              type="button"
              onClick={handleConnectGoogleCalendar}
              style={{
                ...styles.googleSyncBtn,
                backgroundColor: currentUser?.google_calendar_connected ? '#f0fdf4' : '#eff6ff',
                borderColor: currentUser?.google_calendar_connected ? '#bbf7d0' : '#bfdbfe',
                color: currentUser?.google_calendar_connected ? '#15803d' : '#1d4ed8',
              }}
              title={
                currentUser?.google_calendar_connected
                  ? 'Cuenta de Google Calendar vinculada. Haz clic si deseas reconectar.'
                  : 'Conectar tu calendario de Google para sincronizar tus turnos'
              }
            >
              <CalendarIcon size={16} />
              <span>
                {currentUser?.google_calendar_connected
                  ? 'Google Calendar Conectado'
                  : 'Conectar cuenta de Google Calendar'}
              </span>
              <ExternalLink size={13} />
            </button>
          )}
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Recargar
          </button>
          <Link to="/agenda/nueva" style={styles.createBtn}>
            <Plus size={18} />
            Agendar Nueva Cita
          </Link>
        </div>
      </div>

      {/* Alertas */}
      {successMsg && (
        <div style={styles.successBox}>
          <CheckCircle2 size={18} color="#16a34a" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div style={styles.errorBox}>
          <AlertCircle size={18} color="#dc2626" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Cabecera de Filtros: 1. Pestañas Superiores por Barbero (Solo para ADMIN y OWNER) + 2. Selector de Fecha y Estado */}
      <div style={styles.filtersContainer}>
        {/* Fila 1: Pestañas Horizontales Dinámicas por Barbero (Ocultas si el rol es BARBER) */}
        {!isBarberRole && (
          <>
            <div style={styles.barberosTabsSection}>
              <span style={styles.tabsSectionLabel}>
                <Users size={15} color="#2563eb" /> {profSing}:
              </span>
              <div style={styles.barberosTabsRow}>
                <button
                  type="button"
                  onClick={() => setSelectedBarberoId('TODOS')}
                  style={{
                    ...styles.barberoTabPill,
                    backgroundColor: selectedBarberoId === 'TODOS' ? '#2563eb' : '#f1f5f9',
                    color: selectedBarberoId === 'TODOS' ? '#ffffff' : '#334155',
                    borderColor: selectedBarberoId === 'TODOS' ? '#2563eb' : '#e2e8f0',
                    boxShadow:
                      selectedBarberoId === 'TODOS'
                        ? '0 2px 6px rgba(37, 99, 235, 0.25)'
                        : 'none',
                  }}
                >
                  <span>Todos los {profPlur}</span>
                  <span
                    style={{
                      ...styles.tabCountBadge,
                      backgroundColor:
                        selectedBarberoId === 'TODOS' ? 'rgba(255,255,255,0.22)' : '#e2e8f0',
                      color: selectedBarberoId === 'TODOS' ? '#ffffff' : '#475569',
                    }}
                  >
                    {citas.length}
                  </span>
                </button>

                {barberosTabs.map((b) => {
                  const isActive = String(selectedBarberoId) === String(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBarberoId(String(b.id))}
                      style={{
                        ...styles.barberoTabPill,
                        backgroundColor: isActive ? '#2563eb' : '#f8fafc',
                        color: isActive ? '#ffffff' : '#334155',
                        borderColor: isActive ? '#2563eb' : '#cbd5e1',
                        boxShadow: isActive ? '0 2px 6px rgba(37, 99, 235, 0.25)' : 'none',
                      }}
                    >
                      <User size={14} />
                      <span>{b.nombre}</span>
                      <span
                        style={{
                          ...styles.tabCountBadge,
                          backgroundColor: isActive ? 'rgba(255,255,255,0.22)' : '#e2e8f0',
                          color: isActive ? '#ffffff' : '#475569',
                        }}
                      >
                        {b.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={styles.divider} />
          </>
        )}

        {/* Fila 2: Filtros Combinados de Fecha y Estado */}
        <div style={styles.toolbar}>
          <div style={styles.dateSelector}>
            <CalendarIcon size={18} color="#2563eb" />
            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#334155' }}>Fecha:</span>
            <input
              type="date"
              value={selectedFecha}
              onChange={(e) => setSelectedFecha(e.target.value)}
              style={styles.dateInput}
            />
          </div>

          <div style={styles.statusFilters}>
            {['TODOS', 'CONFIRMADA', 'PENDIENTE', 'COMPLETADA', 'CANCELADA'].map((st) => {
              const isSelected = selectedEstado === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedEstado(st)}
                  style={{
                    ...styles.filterPill,
                    backgroundColor: isSelected ? '#0f172a' : '#f8fafc',
                    color: isSelected ? '#ffffff' : '#475569',
                    borderColor: isSelected ? '#0f172a' : '#e2e8f0',
                  }}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lista de Tarjetas de Turno */}
      {loading ? (
        <div style={styles.loadingBox}>
          <RefreshCw size={24} className="spinning" color="#2563eb" />
          <p>Consultando agenda operativa...</p>
        </div>
      ) : filteredCitas.length > 0 ? (
        <div style={styles.citasList}>
          {filteredCitas.map((c) => {
            if (c.tipo_evento === 'BLOQUEO_MANUAL') {
              return (
                <div
                  key={c.id}
                  style={{
                    ...styles.citaCard,
                    borderLeft: '5px solid #f97316',
                    backgroundColor: '#181e2e',
                  }}
                >
                  <div style={styles.timeBlock}>
                    <div style={{ ...styles.timeText, color: '#ffffff' }}>
                      <Clock size={16} color="#f97316" />
                      {c.hora_inicio?.slice(0, 5)} - {c.hora_fin?.slice(0, 5)}
                    </div>
                    <span
                      style={{
                        ...styles.statusBadge,
                        backgroundColor: 'rgba(249, 115, 22, 0.2)',
                        color: '#f97316',
                        border: '1px solid rgba(249, 115, 22, 0.4)',
                      }}
                    >
                      PAUSA / BLOQUEO
                    </span>
                  </div>

                  <div style={styles.clientBlock}>
                    <div style={{ ...styles.clientName, color: '#f97316', fontWeight: 700 }}>
                      <PauseCircle size={18} color="#f97316" />
                      {c.notas || 'Pausa / Descanso'}
                    </div>
                    <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
                      Franja reservada para el {profSing.toLowerCase()}. Los clientes no podrán agendar citas en este horario.
                    </div>
                  </div>

                  <div style={styles.serviceBlock}>
                    <div style={{ ...styles.barberName, color: '#cbd5e1' }}>
                      {profSing}: <strong style={{ color: '#ffffff' }}>{c.barbero_nombre || 'Asignado'}</strong>
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                      Bloqueo Manual
                    </div>
                  </div>

                  <div style={styles.actionsBlock}>
                    <button
                      onClick={() => handleDelete(c.id, c.notas || 'este bloqueo')}
                      style={{
                        ...styles.btnDelete,
                        backgroundColor: 'rgba(239, 68, 68, 0.15)',
                        color: '#f87171',
                        width: 'auto',
                        padding: '6px 12px',
                        gap: 6,
                        display: 'inline-flex',
                        alignItems: 'center',
                      }}
                      title="Desbloquear horario"
                    >
                      <Trash2 size={15} /> Desbloquear
                    </button>
                  </div>
                </div>
              );
            }

            const estadoUpper = (c.estado || '').toUpperCase();
            const isConfirmada = estadoUpper === 'CONFIRMADA';
            const isPendiente = estadoUpper === 'PENDIENTE';
            const isCompleted = estadoUpper === 'COMPLETADA';
            const isCanComplete = isConfirmada || isPendiente;
            const whatsappUrl = crearEnlaceWhatsApp(
              c.cliente_telefono,
              mensajeCita({
                clienteNombre: c.cliente_nombre,
                servicioNombre: c.servicio_nombre,
                fecha: c.fecha,
                horaInicio: c.hora_inicio,
                negocioNombre,
              })
            );

            const cardBorderColor = isCompleted
              ? '#64748b'
              : isConfirmada
              ? '#22c55e'
              : isPendiente
              ? '#f59e0b'
              : '#ef4444';

            const badgeBg = isCompleted
              ? '#f1f5f9'
              : isConfirmada
              ? '#dcfce7'
              : isPendiente
              ? '#fef3c7'
              : '#fee2e2';

            const badgeColor = isCompleted
              ? '#334155'
              : isConfirmada
              ? '#15803d'
              : isPendiente
              ? '#b45309'
              : '#991b1b';

            const badgeBorder = isCompleted
              ? '1px solid #cbd5e1'
              : isConfirmada
              ? '1px solid #86efac'
              : isPendiente
              ? '1px solid #fde68a'
              : '1px solid #fca5a5';

            return (
              <div
                key={c.id}
                style={{
                  ...styles.citaCard,
                  borderLeft: `5px solid ${cardBorderColor}`,
                }}
              >
                {/* Bloque 1: Hora de Inicio/Fin Destacada y Estado */}
                <div style={styles.timeBlock}>
                  <div style={styles.timeHighlightPill}>
                    <Clock
                      size={16}
                      color={isConfirmada ? '#15803d' : isPendiente ? '#b45309' : '#2563eb'}
                    />
                    <span>
                      {c.hora_inicio?.slice(0, 5)} - {c.hora_fin?.slice(0, 5)}
                    </span>
                  </div>
                  <span
                    style={{
                      ...styles.statusBadge,
                      backgroundColor: badgeBg,
                      color: badgeColor,
                      border: badgeBorder,
                      fontWeight: 700,
                    }}
                  >
                    {c.estado}
                  </span>
                </div>

                {/* Bloque 2: Datos del Cliente (Nombre y Teléfono Resaltados) */}
                <div style={styles.clientBlock}>
                  <div style={styles.clientName}>
                    <User size={16} color="#2563eb" />
                    {c.cliente_nombre || 'Cliente sin registrar'}
                  </div>
                  <div style={styles.clientContact}>
                    {c.cliente_telefono && (
                      <span style={styles.phoneHighlightPill}>
                        <Phone size={12} color="#1d4ed8" /> {c.cliente_telefono}
                      </span>
                    )}
                    {c.cliente_correo && (
                      <span style={styles.contactPill}>
                        <Mail size={12} /> {c.cliente_correo}
                      </span>
                    )}
                  </div>
                  {c.notas && <div style={styles.notasText}>&ldquo;{c.notas}&rdquo;</div>}
                </div>

                {/* Bloque 3: Servicio, Especialista y Valor */}
                <div style={styles.serviceBlock}>
                  <div style={styles.serviceName}>
                    <Scissors size={15} color="#d97706" />
                    {c.servicio_nombre || 'Servicio General'}
                  </div>
                  <div style={styles.barberName}>
                    {profSing}: <strong>{c.barbero_nombre || 'Asignado'}</strong>
                  </div>
                  <div style={styles.priceTag}>
                    {formatCurrency(Number(c.precio_servicio || 0))}
                  </div>
                </div>

                {/* Bloque 4: Botones de Acción (Contactar, Completar, Cancelar, Eliminar) */}
                <div style={styles.actionsBlock}>
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={styles.btnWhatsapp}
                      title={`Escribir por WhatsApp a ${c.cliente_nombre || 'el cliente'}`}
                    >
                      <MessageCircle size={15} /> Contactar
                    </a>
                  )}
                  {isCanComplete && (
                    <button
                      onClick={() => handleStatusChange(c.id, 'COMPLETADA')}
                      style={styles.btnComplete}
                      title="Marcar cita como completada"
                    >
                      <CheckCircle size={15} /> Completar
                    </button>
                  )}
                  {isCanComplete && (
                    <button
                      onClick={() => handleStatusChange(c.id, 'CANCELADA')}
                      style={styles.btnCancel}
                      title="Cancelar cita"
                    >
                      <XCircle size={15} /> Cancelar
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(c.id, c.cliente_nombre || '')}
                    style={styles.btnDelete}
                    title="Eliminar de la agenda"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={styles.emptyBox}>
          <CalendarIcon size={44} color="#94a3b8" />
          <h4 style={{ margin: '0.75rem 0 0.25rem 0', color: '#1e293b' }}>
            No se encontraron turnos para los filtros seleccionados ({selectedFecha})
          </h4>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Prueba cambiando la pestaña del {profSing.toLowerCase()}, el filtro de estado o selecciona otra fecha.
          </p>
          <Link to="/agenda/nueva" style={styles.emptyBtn}>
            <Plus size={16} /> Agendar Turno Ahora
          </Link>
        </div>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    width: '100%',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1rem',
    backgroundColor: '#ffffff',
    padding: '1.25rem 1.5rem',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  title: {
    fontSize: '1.4rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  subtitle: {
    fontSize: '0.9rem',
    color: '#64748b',
    margin: '0.25rem 0 0 0',
  },
  refreshBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    color: '#334155',
    padding: '0.5rem 1rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 500,
    cursor: 'pointer',
  },
  googleSyncBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    border: '1px solid',
    padding: '0.5rem 0.95rem',
    borderRadius: '8px',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  createBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#2563eb',
    border: 'none',
    color: '#ffffff',
    padding: '0.5rem 1.15rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
    textDecoration: 'none',
  },
  successBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    backgroundColor: '#f0fdf4',
    border: '1px solid #bbf7d0',
    color: '#16a34a',
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    fontSize: '0.9rem',
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#dc2626',
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    fontSize: '0.9rem',
  },
  filtersContainer: {
    backgroundColor: '#ffffff',
    padding: '1.15rem 1.35rem',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  barberosTabsSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
    flexWrap: 'wrap',
  },
  tabsSectionLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#334155',
    whiteSpace: 'nowrap',
  },
  barberosTabsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    flexWrap: 'wrap',
    flex: 1,
  },
  barberoTabPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.45rem 0.95rem',
    borderRadius: '9999px',
    border: '1px solid #cbd5e1',
    fontSize: '0.84rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  tabCountBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '20px',
    height: '20px',
    padding: '0 6px',
    borderRadius: '9999px',
    fontSize: '0.74rem',
    fontWeight: 700,
  },
  divider: {
    height: '1px',
    backgroundColor: '#f1f5f9',
    width: '100%',
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '1rem',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateSelector: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
  },
  dateInput: {
    padding: '0.45rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  statusFilters: {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap',
  },
  filterPill: {
    padding: '0.42rem 0.9rem',
    borderRadius: '9999px',
    border: '1px solid #e2e8f0',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  citasList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.85rem',
  },
  citaCard: {
    backgroundColor: '#ffffff',
    borderRadius: '10px',
    padding: '1.25rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '1.25rem',
  },
  timeBlock: {
    minWidth: '150px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '0.4rem',
  },
  timeText: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  timeHighlightPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '1rem',
    fontWeight: 700,
    color: '#0f172a',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    padding: '0.3rem 0.65rem',
    borderRadius: '8px',
  },
  statusBadge: {
    display: 'inline-block',
    padding: '0.2rem 0.65rem',
    borderRadius: '9999px',
    fontSize: '0.72rem',
    fontWeight: 700,
    textTransform: 'uppercase',
  },
  clientBlock: {
    flex: '1.2',
    minWidth: '210px',
  },
  clientName: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  clientContact: {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap',
    marginTop: '0.4rem',
  },
  phoneHighlightPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    fontSize: '0.78rem',
    fontWeight: 600,
    color: '#1e40af',
    backgroundColor: '#eff6ff',
    border: '1px solid #dbeafe',
    padding: '0.2rem 0.55rem',
    borderRadius: '6px',
  },
  contactPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    fontSize: '0.75rem',
    color: '#64748b',
    backgroundColor: '#f1f5f9',
    padding: '0.2rem 0.5rem',
    borderRadius: '6px',
  },
  notasText: {
    fontSize: '0.8rem',
    color: '#64748b',
    fontStyle: 'italic',
    marginTop: '0.35rem',
  },
  serviceBlock: {
    flex: '1',
    minWidth: '180px',
  },
  serviceName: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontWeight: 700,
    color: '#0f172a',
    fontSize: '0.96rem',
  },
  barberName: {
    fontSize: '0.82rem',
    color: '#475569',
    marginTop: '0.25rem',
  },
  priceTag: {
    fontSize: '0.95rem',
    fontWeight: 700,
    color: '#16a34a',
    marginTop: '0.25rem',
  },
  actionsBlock: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  btnWhatsapp: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    backgroundColor: '#25d366',
    border: '1px solid #1ebe5b',
    color: '#ffffff',
    padding: '0.42rem 0.8rem',
    borderRadius: '6px',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
    textDecoration: 'none',
  },
  btnComplete: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    backgroundColor: '#dcfce7',
    border: '1px solid #86efac',
    color: '#15803d',
    padding: '0.42rem 0.8rem',
    borderRadius: '6px',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  btnCancel: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    backgroundColor: '#fee2e2',
    border: '1px solid #fca5a5',
    color: '#991b1b',
    padding: '0.42rem 0.8rem',
    borderRadius: '6px',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  btnDelete: {
    padding: '0.42rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    color: '#64748b',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '3rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.75rem',
    color: '#64748b',
  },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '3.5rem 1rem',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  emptyBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    marginTop: '1.25rem',
    padding: '0.55rem 1.25rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    borderRadius: '6px',
    fontSize: '0.85rem',
    fontWeight: 600,
    textDecoration: 'none',
  },
};

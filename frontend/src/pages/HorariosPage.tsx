import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { HorarioBarbero, Usuario } from '../types';
import { SearchableSelect } from '../components/SearchableSelect';
import { Modal } from '../components/Modal';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { useAuth } from '../context/AuthContext';
import {
  Clock,
  Calendar,
  Users,
  Plus,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
  X,
  ExternalLink,
} from 'lucide-react';

const RAW_API = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3001/api/v1';
const BACKEND_ORIGIN = RAW_API.replace(/\/api(\/v1)?\/?$/, '');

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

interface ScheduleBlockSummary {
  daysLabel: string;
  timeRange: string;
  daysCount: number;
  isException: boolean;
  items: HorarioBarbero[];
}

interface BarberoScheduleRow {
  usuario_id: string;
  barbero_nombre: string;
  totalDias: number;
  primaryBlocks: ScheduleBlockSummary[];
  exceptionBlocks: ScheduleBlockSummary[];
  allItems: HorarioBarbero[];
  searchText: string;
}

/**
 * Formatea una lista ordenada de números de día (1..7) en texto legible:
 * Ej: [1,2,3,4,5,6] -> "Lunes a Sábado"
 * Ej: [1,2,3,4,5] -> "Lunes a Viernes"
 * Ej: [1,3,5] -> "Lunes, Miércoles y Viernes"
 */
function formatDaysGroup(days: number[]): string {
  const uniqueSorted = Array.from(new Set(days)).sort((a, b) => a - b);
  if (uniqueSorted.length === 0) return '';
  if (uniqueSorted.length === 1) {
    return DIAS[(uniqueSorted[0] - 1) % 7] || `Día ${uniqueSorted[0]}`;
  }

  const ranges: { start: number; end: number }[] = [];
  let start = uniqueSorted[0];
  let prev = uniqueSorted[0];

  for (let i = 1; i < uniqueSorted.length; i++) {
    const curr = uniqueSorted[i];
    if (curr === prev + 1) {
      prev = curr;
    } else {
      ranges.push({ start, end: prev });
      start = curr;
      prev = curr;
    }
  }
  ranges.push({ start, end: prev });

  const parts = ranges.map((r) => {
    const startName = DIAS[(r.start - 1) % 7];
    const endName = DIAS[(r.end - 1) % 7];
    if (r.start === r.end) return startName;
    if (r.end - r.start >= 2) return `${startName} a ${endName}`;
    return `${startName} y ${endName}`;
  });

  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} y ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
}

export const HorariosPage: React.FC = () => {
  const { currentUser, refreshUser } = useAuth();
  const [horarios, setHorarios] = useState<HorarioBarbero[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [isJornadaModalOpen, setIsJornadaModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    usuario_id: '',
    dia_semana: 1,
    hora_inicio: '09:00',
    hora_fin: '19:00',
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resNegocio = await api.getNegocio();

      setHorarios(resNegocio.horarios || []);
      const barberosFiltrados = (resNegocio.barberos || []).filter(
        (b) => (b.rol || b.rol_nombre || '').toUpperCase() !== 'SUPERADMIN'
      );
      setBarberos(barberosFiltrados);

      if (barberosFiltrados.length > 0) {
        const defaultBarberoId = String(barberosFiltrados[0].id);
        setFormData((prev) => ({
          ...prev,
          usuario_id: prev.usuario_id || defaultBarberoId,
        }));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar horarios de los barberos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('google_connected') === 'true') {
      setSuccessMsg(
        '¡Cuenta vinculada con Google Calendar exitosamente! Las citas confirmadas se sincronizarán de forma automática en tu calendario.'
      );
      refreshUser();
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (params.get('google_error')) {
      setErrorMsg(
        `No se pudo completar la vinculación con Google Calendar: ${params.get('google_error')}`
      );
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    fetchData();
  }, []);

  const handleConnectGoogleCalendar = (targetUserId?: string | number) => {
    const uid = targetUserId || currentUser?.id || '';
    const returnTo = '/negocio/horarios';
    window.location.href = `${BACKEND_ORIGIN}/auth/google?userId=${encodeURIComponent(
      String(uid)
    )}&returnTo=${encodeURIComponent(returnTo)}`;
  };

  const handleSaveHorario = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await api.saveHorario({
        ...formData,
        dia_semana: Number(formData.dia_semana),
        hora_inicio:
          formData.hora_inicio.length === 5 ? `${formData.hora_inicio}:00` : formData.hora_inicio,
        hora_fin: formData.hora_fin.length === 5 ? `${formData.hora_fin}:00` : formData.hora_fin,
      });
      setSuccessMsg('Jornada semanal guardada exitosamente.');
      setIsJornadaModalOpen(false);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar la jornada de turno');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteHorario = async (h: HorarioBarbero) => {
    const diaNombre = DIAS[(h.dia_semana - 1) % 7] || `Día ${h.dia_semana}`;
    if (
      !window.confirm(
        `¿Deseas eliminar la jornada del día ${diaNombre} (${h.hora_inicio?.slice(0, 5)} - ${h.hora_fin?.slice(0, 5)}) para ${h.barbero_nombre || 'este barbero'}?`
      )
    )
      return;
    try {
      await api.deleteHorario(String(h.id));
      setSuccessMsg(`Jornada del ${diaNombre} eliminada correctamente.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al eliminar la jornada semanal');
    }
  };

  const handleDeleteAllBarberoHorarios = async (row: BarberoScheduleRow) => {
    if (
      !window.confirm(
        `¿Deseas eliminar las ${row.allItems.length} jornadas semanales configuradas para ${row.barbero_nombre}?`
      )
    )
      return;
    try {
      await Promise.all(row.allItems.map((item) => api.deleteHorario(String(item.id))));
      setSuccessMsg(`Se eliminaron todas las jornadas de ${row.barbero_nombre}.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al eliminar las jornadas del barbero');
    }
  };

  // Consolidación de horarios agrupados por profesional (incluyendo todos los barberos activos de la sucursal)
  const consolidatedHorarios = useMemo<BarberoScheduleRow[]>(() => {
    const byBarber = new Map<
      string,
      {
        nombre: string;
        correo: string;
        googleConnected: boolean;
        items: HorarioBarbero[];
      }
    >();

    for (const b of barberos) {
      const uid = String(b.id);
      byBarber.set(uid, {
        nombre: b.nombre_completo || b.nombre || 'Barbero',
        correo: b.correo || b.email || '',
        googleConnected: Boolean(b.google_calendar_connected),
        items: [],
      });
    }

    for (const h of horarios) {
      const uid = String(h.usuario_id || h.barbero_nombre || 'default');
      const existing = byBarber.get(uid);
      const nombre = h.barbero_nombre || 'Barbero asignado';
      if (!existing) {
        const matchBarber = barberos.find((b) => String(b.id) === uid);
        byBarber.set(uid, {
          nombre: matchBarber?.nombre_completo || matchBarber?.nombre || nombre,
          correo: matchBarber?.correo || matchBarber?.email || '',
          googleConnected: Boolean(matchBarber?.google_calendar_connected),
          items: [h],
        });
      } else {
        existing.items.push(h);
      }
    }

    const rows: BarberoScheduleRow[] = [];

    for (const [usuario_id, group] of byBarber.entries()) {
      const sortedItems = [...group.items].sort(
        (a, b) => Number(a.dia_semana) - Number(b.dia_semana)
      );

      const byTimeRange = new Map<string, { days: number[]; items: HorarioBarbero[] }>();
      for (const item of sortedItems) {
        const range = `${item.hora_inicio?.slice(0, 5)} - ${item.hora_fin?.slice(0, 5)}`;
        const entry = byTimeRange.get(range);
        if (!entry) {
          byTimeRange.set(range, { days: [Number(item.dia_semana)], items: [item] });
        } else {
          entry.days.push(Number(item.dia_semana));
          entry.items.push(item);
        }
      }

      const rawBlocks = Array.from(byTimeRange.entries()).map(([timeRange, data]) => {
        const uniqueDays = Array.from(new Set(data.days)).sort((a, b) => a - b);
        return {
          daysLabel: formatDaysGroup(uniqueDays),
          timeRange,
          daysCount: uniqueDays.length,
          firstDay: uniqueDays[0] || 1,
          items: data.items,
        };
      });

      const maxDaysCount = Math.max(...rawBlocks.map((b) => b.daysCount), 0);
      const hasMultiplePatterns = rawBlocks.length > 1;

      const blocks: ScheduleBlockSummary[] = rawBlocks
        .sort((a, b) => {
          if (b.daysCount !== a.daysCount) return b.daysCount - a.daysCount;
          return a.firstDay - b.firstDay;
        })
        .map((b, idx) => ({
          daysLabel: b.daysLabel,
          timeRange: b.timeRange,
          daysCount: b.daysCount,
          isException: hasMultiplePatterns && idx > 0 && b.daysCount <= maxDaysCount,
          items: b.items,
        }));

      const primaryBlocks = blocks.filter((b) => !b.isException);
      const exceptionBlocks = blocks.filter((b) => b.isException);
      const totalUniqueDays = new Set(sortedItems.map((i) => Number(i.dia_semana))).size;

      const searchText = [
        group.nombre,
        group.correo,
        group.googleConnected ? 'conectado google calendar' : 'sin vincular',
        ...blocks.map((b) => `${b.daysLabel} ${b.timeRange}`),
      ]
        .join(' ')
        .toLowerCase();

      rows.push({
        usuario_id,
        barbero_nombre: group.nombre,
        barbero_correo: group.correo,
        google_calendar_connected: group.googleConnected,
        totalDias: totalUniqueDays,
        primaryBlocks,
        exceptionBlocks,
        allItems: sortedItems,
        searchText,
      });
    }

    return rows.sort((a, b) => a.barbero_nombre.localeCompare(b.barbero_nombre));
  }, [horarios, barberos]);

  // Columnas de la tabla consolidada por profesional (con botón individual de Google Calendar por barbero)
  const jornadasColumns = useMemo<DataTableColumn<BarberoScheduleRow>[]>(
    () => [
      {
        key: 'barbero',
        header: 'Profesional',
        width: '20%',
        render: (row) => (
          <div>
            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.94rem' }}>
              {row.barbero_nombre}
            </div>
            {row.barbero_correo && (
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.1rem' }}>
                {row.barbero_correo}
              </div>
            )}
            <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.15rem' }}>
              {row.totalDias} {row.totalDias === 1 ? 'día activo' : 'días activos'} en la semana
            </div>
          </div>
        ),
      },
      {
        key: 'jornada_consolidada',
        header: 'Jornada Semanal Consolidada & Excepciones',
        width: '34%',
        render: (row) => (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {row.primaryBlocks.length === 0 ? (
              <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontStyle: 'italic' }}>
                Sin jornada asignada aún
              </span>
            ) : (
              row.primaryBlocks.map((block, i) => (
                <div key={i} style={styles.consolidatedPrimaryPill}>
                  <Calendar size={14} color="#1d4ed8" />
                  <span style={{ fontWeight: 700, color: '#1e3a8a' }}>{block.daysLabel}:</span>
                  <span style={{ fontWeight: 700, color: '#2563eb' }}>{block.timeRange}</span>
                </div>
              ))
            )}

            {row.exceptionBlocks.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {row.exceptionBlocks.map((ex, i) => (
                  <div key={i} style={styles.consolidatedExceptionPill}>
                    <Clock size={13} color="#d97706" />
                    <span style={{ fontWeight: 700 }}>Excepción &bull; {ex.daysLabel}:</span>
                    <span>{ex.timeRange}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ),
      },
      {
        key: 'desglose_dias',
        header: 'Días Configurados',
        width: '18%',
        render: (row) => (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            {row.allItems.length === 0 ? (
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>—</span>
            ) : (
              row.allItems.map((h) => {
                const diaCorto = (DIAS[(h.dia_semana - 1) % 7] || '').slice(0, 3);
                const diaCompleto = DIAS[(h.dia_semana - 1) % 7] || `Día ${h.dia_semana}`;
                return (
                  <span
                    key={h.id}
                    style={styles.dayMiniChip}
                    title={`${diaCompleto}: ${h.hora_inicio?.slice(0, 5)} - ${h.hora_fin?.slice(0, 5)}`}
                  >
                    <span>{diaCorto}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteHorario(h)}
                      style={styles.dayMiniRemoveBtn}
                      title={`Eliminar turno del ${diaCompleto}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                );
              })
            )}
          </div>
        ),
      },
      {
        key: 'google_calendar',
        header: 'Google Calendar',
        width: '18%',
        render: (row) => (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.35rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '0.18rem 0.55rem',
                borderRadius: '9999px',
                backgroundColor: row.google_calendar_connected ? '#dcfce7' : '#f1f5f9',
                color: row.google_calendar_connected ? '#15803d' : '#64748b',
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: row.google_calendar_connected ? '#16a34a' : '#94a3b8',
                }}
              />
              {row.google_calendar_connected ? 'Conectado' : 'Sin vincular'}
            </span>
            <button
              type="button"
              onClick={() => handleConnectGoogleCalendar(row.usuario_id)}
              style={styles.googleBarberBtn}
              title={`Vincular cuenta de Google Calendar para ${row.barbero_nombre}`}
            >
              <Calendar size={13} />
              <span>Conectar con Google Calendar</span>
              <ExternalLink size={12} />
            </button>
          </div>
        ),
      },
      {
        key: 'acciones',
        header: 'Acciones',
        align: 'right',
        width: '10%',
        render: (row) => (
          <div style={{ display: 'inline-flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => {
                setFormData((prev) => ({ ...prev, usuario_id: row.usuario_id }));
                setIsJornadaModalOpen(true);
              }}
              style={styles.addDayBtn}
              title="Agregar día laboral a este barbero"
            >
              <Plus size={13} />
              <span>Día</span>
            </button>
            {row.allItems.length > 0 && (
              <button
                type="button"
                onClick={() => handleDeleteAllBarberoHorarios(row)}
                title="Limpiar toda la semana de este barbero"
                style={styles.unblockBtn}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ),
      },
    ],
    [horarios, barberos]
  );

  return (
    <div style={styles.container}>
      {/* Header Superior (Únicamente gestión de Jornadas Semanales Recurrentes) */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Horarios y Turnos de Barberos</h2>
          <p style={styles.subtitle}>
            Módulo Configuración &bull; Jornadas semanales recurrentes por profesional y sincronización individual con Google Calendar
          </p>
        </div>
        <div style={styles.headerActions}>
          <button onClick={fetchData} style={styles.refreshBtn} type="button">
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button
            onClick={() => setIsJornadaModalOpen(true)}
            style={styles.primaryActionBtn}
            type="button"
          >
            <Plus size={17} />
            + Asignar Jornada
          </button>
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

      {/* Tabla Consolidada de Jornadas Semanales por Profesional */}
      <DataTable<BarberoScheduleRow>
        title="Jornadas Semanales por Profesional"
        subtitle={`${consolidatedHorarios.length} profesionales con horarios semanales consolidados (${horarios.length} turnos diarios en total)`}
        icon={<Clock size={20} color="#d97706" />}
        iconBgColor="#fef3c7"
        subHeaderBanner={
          <div style={styles.barberosBar}>
            <Users size={16} color="#64748b" />
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
              Barberos Activos en Turno:{' '}
              {barberos.map((b) => b.nombre_completo || b.nombre).join(', ') || 'Sin barberos'}
            </span>
          </div>
        }
        data={consolidatedHorarios}
        columns={jornadasColumns}
        rowKey={(row) => row.usuario_id}
        searchPlaceholder="Buscar por barbero, día o rango horario..."
        searchMatcher={(row, q) => row.searchText.includes(q)}
        loading={loading}
        emptyIcon={<Clock size={40} color="#94a3b8" />}
        emptyMessage='No hay turnos semanales registrados aún. Haz clic en "+ Asignar Jornada" para configurar uno.'
      />

      {/* Modal: + Asignar Jornada Semanal */}
      <Modal
        isOpen={isJornadaModalOpen}
        onClose={() => setIsJornadaModalOpen(false)}
        title="Asignar Jornada Semanal"
        subtitle="Configura el horario continuo recurrente según el día de la semana"
        icon={<Clock size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="520px"
      >
        <form onSubmit={handleSaveHorario} style={styles.form}>
          <div>
            <label style={styles.label}>Barbero *</label>
            <SearchableSelect
              required
              value={formData.usuario_id}
              onChange={(val) => setFormData({ ...formData, usuario_id: val })}
              placeholder="Buscar o seleccionar barbero..."
              options={barberos.map((b) => ({
                id: String(b.id),
                label: b.nombre_completo || b.nombre || 'Barbero',
                subLabel: b.rol === 'OWNER' ? 'Administrador / Barbero' : 'Barbero',
              }))}
            />
          </div>

          <div>
            <label style={styles.label}>Día de la Semana *</label>
            <SearchableSelect
              required
              value={String(formData.dia_semana)}
              onChange={(val) =>
                setFormData({ ...formData, dia_semana: parseInt(val || '1', 10) })
              }
              placeholder="Seleccionar día de la semana..."
              options={[
                { id: '1', label: 'Lunes' },
                { id: '2', label: 'Martes' },
                { id: '3', label: 'Miércoles' },
                { id: '4', label: 'Jueves' },
                { id: '5', label: 'Viernes' },
                { id: '6', label: 'Sábado' },
                { id: '7', label: 'Domingo' },
              ]}
            />
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Hora Apertura *</label>
              <input
                type="time"
                required
                value={formData.hora_inicio}
                onChange={(e) => setFormData({ ...formData, hora_inicio: e.target.value })}
                style={styles.input}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Hora Cierre *</label>
              <input
                type="time"
                required
                value={formData.hora_fin}
                onChange={(e) => setFormData({ ...formData, hora_fin: e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.modalFooter}>
            <button
              type="button"
              onClick={() => setIsJornadaModalOpen(false)}
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.saveBtn}>
              <Clock size={16} />
              {submitting ? 'Guardando...' : 'Guardar Jornada Semanal'}
            </button>
          </div>
        </form>
      </Modal>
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
  headerActions: {
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'center',
    flexWrap: 'wrap',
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
    padding: '0.55rem 1rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 500,
    cursor: 'pointer',
  },
  primaryActionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#2563eb',
    border: 'none',
    color: '#ffffff',
    padding: '0.55rem 1.1rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)',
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
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.5rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
    marginBottom: '1.15rem',
    paddingBottom: '0.9rem',
    borderBottom: '1px solid #f1f5f9',
    flexWrap: 'wrap',
  },
  iconCircle: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  cardSubtitle: {
    margin: '0.2rem 0 0 0',
    fontSize: '0.82rem',
    color: '#64748b',
  },
  accountBadge: {
    marginLeft: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.3rem 0.75rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  googleAccountBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '1rem',
    padding: '1rem 1.25rem',
    borderRadius: '10px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
  },
  googleConnectBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.65rem 1.2rem',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  googleBarberRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '0.75rem',
    padding: '0.65rem 1rem',
    borderRadius: '8px',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
  },
  googleBarberBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    backgroundColor: '#f8fafc',
    color: '#1d4ed8',
    border: '1px solid #bfdbfe',
    borderRadius: '6px',
    padding: '0.35rem 0.75rem',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  barberosBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#f8fafc',
    padding: '0.65rem 1rem',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
  },
  consolidatedPrimaryPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    padding: '0.38rem 0.75rem',
    borderRadius: '8px',
    fontSize: '0.84rem',
    width: 'fit-content',
  },
  consolidatedExceptionPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    backgroundColor: '#fffbeb',
    border: '1px solid #fde68a',
    color: '#b45309',
    padding: '0.28rem 0.65rem',
    borderRadius: '6px',
    fontSize: '0.78rem',
    fontWeight: 600,
  },
  dayMiniChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    color: '#334155',
    fontSize: '0.74rem',
    fontWeight: 600,
    padding: '0.2rem 0.45rem',
    borderRadius: '6px',
  },
  dayMiniRemoveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'transparent',
    border: 'none',
    color: '#dc2626',
    cursor: 'pointer',
    padding: '1px',
    lineHeight: 1,
  },
  addDayBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#1d4ed8',
    padding: '0.38rem 0.65rem',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.78rem',
    fontWeight: 600,
  },
  unblockBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    backgroundColor: '#fee2e2',
    border: '1px solid #fecaca',
    color: '#dc2626',
    padding: '0.38rem 0.65rem',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.78rem',
    fontWeight: 600,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.1rem',
  },
  formRow: {
    display: 'flex',
    gap: '0.85rem',
  },
  label: {
    display: 'block',
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '0.35rem',
  },
  input: {
    width: '100%',
    padding: '0.65rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    color: '#0f172a',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '0.5rem',
    paddingTop: '1rem',
    borderTop: '1px solid #f1f5f9',
  },
  cancelBtn: {
    padding: '0.65rem 1.15rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  saveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    padding: '0.65rem 1.25rem',
    borderRadius: '8px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

export default HorariosPage;

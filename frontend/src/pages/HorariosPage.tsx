import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { hoyEnBogota } from '../utils/fecha';
import { HorarioBarbero, Usuario, Cita } from '../types';
import { SearchableSelect } from '../components/SearchableSelect';
import { Modal } from '../components/Modal';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { useAuth } from '../context/AuthContext';
import { isBarberUser } from '../utils/roles';
import { useRubroConfig } from '../utils/rubro';
import {
  Clock,
  Users,
  Plus,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
  PauseCircle,
  Info,
  Check,
  Calendar,
  Mail,
  ExternalLink,
} from 'lucide-react';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

const DIAS_SEMANA_OPCIONES = [
  { dia: 1, label: 'Lun', fullLabel: 'Lunes' },
  { dia: 2, label: 'Mar', fullLabel: 'Martes' },
  { dia: 3, label: 'Mié', fullLabel: 'Miércoles' },
  { dia: 4, label: 'Jue', fullLabel: 'Jueves' },
  { dia: 5, label: 'Vie', fullLabel: 'Viernes' },
  { dia: 6, label: 'Sáb', fullLabel: 'Sábado' },
  { dia: 7, label: 'Dom', fullLabel: 'Domingo' },
];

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
  barbero_correo?: string;
  google_calendar_connected?: boolean;
  totalDias: number;
  primaryBlocks: ScheduleBlockSummary[];
  exceptionBlocks: ScheduleBlockSummary[];
  allItems: HorarioBarbero[];
  searchText: string;
}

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
  const isBarberRole = isBarberUser(currentUser);
  const { rubro } = useRubroConfig(currentUser?.tenant_id);
  const profSing = rubro.profesionalSingular || 'Especialista';
  const profPlur = rubro.profesionalPlural || 'Especialistas';

  // Pestaña activa para el rol de barbero
  const [activeTab, setActiveTab] = useState<'jornada' | 'bloqueos'>('jornada');

  const [horarios, setHorarios] = useState<HorarioBarbero[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [bloqueos, setBloqueos] = useState<Cita[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [isJornadaModalOpen, setIsJornadaModalOpen] = useState(false);
  const [isBloqueoModalOpen, setIsBloqueoModalOpen] = useState(false);

  const [diasSeleccionadosJornada, setDiasSeleccionadosJornada] = useState<number[]>([1, 2, 3, 4, 5]);

  const toggleDiaJornada = (dia: number) => {
    setDiasSeleccionadosJornada((prev) =>
      prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia].sort((a, b) => a - b)
    );
  };

  const seleccionarDiasJornadaRapido = (tipo: 'LUN_A_VIE' | 'LUN_A_SAB' | 'TODOS') => {
    if (tipo === 'LUN_A_VIE') {
      setDiasSeleccionadosJornada([1, 2, 3, 4, 5]);
    } else if (tipo === 'LUN_A_SAB') {
      setDiasSeleccionadosJornada([1, 2, 3, 4, 5, 6]);
    } else {
      setDiasSeleccionadosJornada([1, 2, 3, 4, 5, 6, 7]);
    }
  };

  const [formData, setFormData] = useState({
    usuario_id: '',
    hora_inicio: '09:00',
    hora_fin: '19:00',
    incluir_pausa: true,
    pausa_inicio: '13:00',
    pausa_fin: '14:00',
  });

  const [bloqueoData, setBloqueoData] = useState({
    fecha: hoyEnBogota(),
    hora_inicio: '13:00',
    hora_fin: '14:00',
    notas: 'Cita médica / Permiso puntual',
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [resNegocio, resCitas] = await Promise.all([
        api.getNegocio(),
        isBarberRole && currentUser?.id
          ? api
              .getCitas({ barbero_id: String(currentUser.id) })
              .catch(() => ({ data: [] as Cita[] }))
          : Promise.resolve({ data: [] as Cita[] }),
      ]);

      const rawHorarios = resNegocio.horarios || [];
      const horariosVisibles =
        isBarberRole && currentUser?.id
          ? rawHorarios.filter((h) => String(h.usuario_id) === String(currentUser.id))
          : rawHorarios;
      setHorarios(horariosVisibles);

      const barberosFiltrados = (resNegocio.barberos || []).filter((b) => {
        if ((b.rol || b.rol_nombre || '').toUpperCase() === 'SUPERADMIN') return false;
        if (isBarberRole && currentUser?.id) {
          return String(b.id) === String(currentUser.id);
        }
        return true;
      });
      setBarberos(barberosFiltrados);

      // Bloqueos personales del barbero
      if (isBarberRole) {
        const bList = (resCitas.data || []).filter(
          (c) =>
            c.tipo_evento === 'BLOQUEO_MANUAL' &&
            (c.estado || '').toUpperCase() !== 'CANCELADA'
        );
        setBloqueos(bList);
      }

      if (barberosFiltrados.length > 0) {
        const defaultBarberoId = isBarberRole
          ? String(currentUser?.id)
          : String(barberosFiltrados[0].id);
        setFormData((prev) => ({
          ...prev,
          usuario_id: isBarberRole ? String(currentUser?.id) : prev.usuario_id || defaultBarberoId,
        }));
      }
    } catch (err: any) {
      setErrorMsg(err.message || `Error al consultar horarios de los ${profPlur.toLowerCase()}`);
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

  const handleSaveHorario = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (diasSeleccionadosJornada.length === 0) {
      setErrorMsg('Por favor selecciona al menos un día de la semana para la jornada laboral.');
      return;
    }
    if (formData.hora_inicio >= formData.hora_fin) {
      setErrorMsg('La hora de inicio de jornada debe ser anterior a la hora de fin.');
      return;
    }
    if (formData.incluir_pausa) {
      if (!formData.pausa_inicio || !formData.pausa_fin) {
        setErrorMsg('Debes especificar la hora de inicio y fin del descanso/almuerzo.');
        return;
      }
      if (formData.pausa_inicio >= formData.pausa_fin) {
        setErrorMsg('La hora de inicio del almuerzo debe ser anterior a la hora de fin.');
        return;
      }
      if (formData.pausa_inicio < formData.hora_inicio || formData.pausa_fin > formData.hora_fin) {
        setErrorMsg('La franja de almuerzo/descanso debe situarse dentro de la jornada laboral.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const targetUserId = isBarberRole ? String(currentUser?.id) : formData.usuario_id;
      await api.saveHorario({
        usuario_id: targetUserId,
        dias_semana: diasSeleccionadosJornada,
        hora_inicio:
          formData.hora_inicio.length === 5 ? `${formData.hora_inicio}:00` : formData.hora_inicio,
        hora_fin: formData.hora_fin.length === 5 ? `${formData.hora_fin}:00` : formData.hora_fin,
        pausa_inicio: formData.incluir_pausa
          ? formData.pausa_inicio.length === 5
            ? `${formData.pausa_inicio}:00`
            : formData.pausa_inicio
          : null,
        pausa_fin: formData.incluir_pausa
          ? formData.pausa_fin.length === 5
            ? `${formData.pausa_fin}:00`
            : formData.pausa_fin
          : null,
      });
      setSuccessMsg(
        `Jornada laboral y descanso configurados exitosamente para ${diasSeleccionadosJornada.length} día(s).`
      );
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
        `¿Deseas eliminar la jornada del día ${diaNombre} (${h.hora_inicio?.slice(0, 5)} - ${h.hora_fin?.slice(0, 5)})?`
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

  const handleSaveBloqueo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!bloqueoData.fecha) {
      setErrorMsg('Por favor especifica la fecha para la excepción puntual.');
      return;
    }
    if (bloqueoData.hora_inicio >= bloqueoData.hora_fin) {
      setErrorMsg('La hora de inicio debe ser anterior a la hora de fin.');
      return;
    }

    setSubmitting(true);
    try {
      const barberoId = String(currentUser?.id);
      await api.createBloqueoManual(barberoId, {
        tipo: 'PUNTUAL',
        fecha: bloqueoData.fecha,
        hora_inicio: bloqueoData.hora_inicio,
        hora_fin: bloqueoData.hora_fin,
        notas: bloqueoData.notas || 'Excepción puntual / Permiso',
      });
      setSuccessMsg('Excepción puntual registrada exitosamente.');
      setIsBloqueoModalOpen(false);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar la excepción');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBloqueo = async (id: string, fecha: string) => {
    if (!window.confirm(`¿Deseas desbloquear la pausa o excepción del día ${fecha}?`)) return;
    try {
      await api.deleteCita(id);
      setSuccessMsg(`Excepción del ${fecha} eliminada correctamente.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al eliminar la excepción');
    }
  };

  const handleConnectGoogleCalendar = async () => {
    setErrorMsg(null);
    try {
      window.location.href = await api.getGoogleAuthUrl('/negocio/horarios');
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo iniciar la vinculación con Google Calendar');
    }
  };

  // Perfil propio exclusivo del barbero autenticado
  const miPerfilBarbero = useMemo(() => {
    if (!currentUser?.id) return null;
    return barberos.find((b) => String(b.id) === String(currentUser.id)) || currentUser;
  }, [barberos, currentUser]);

  const miNombreBarbero =
    miPerfilBarbero?.nombre_completo || miPerfilBarbero?.nombre || currentUser?.nombre || profSing;
  const miCorreoBarbero =
    miPerfilBarbero?.correo || miPerfilBarbero?.email || currentUser?.correo || currentUser?.email || '';
  const miGoogleConnected = Boolean(
    miPerfilBarbero?.google_calendar_connected ?? currentUser?.google_calendar_connected
  );
  const misIniciales = miNombreBarbero
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'SG';

  // Horarios propios del barbero agrupados por día de la semana (1 a 7)
  const misHorariosPorDia = useMemo(() => {
    const map = new Map<number, HorarioBarbero>();
    for (const h of horarios) {
      if (!isBarberRole || String(h.usuario_id) === String(currentUser?.id)) {
        map.set(Number(h.dia_semana), h);
      }
    }
    return map;
  }, [horarios, isBarberRole, currentUser?.id]);

  // Consolidación de horarios exclusivamente para roles administrativos (ADMIN / OWNER / SUPERADMIN)
  const consolidatedHorarios = useMemo<BarberoScheduleRow[]>(() => {
    if (isBarberRole) return [];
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
        const pausaStr =
          item.pausa_inicio && item.pausa_fin
            ? ` (🍽️ ${item.pausa_inicio.slice(0, 5)} - ${item.pausa_fin.slice(0, 5)})`
            : '';
        const range = `${item.hora_inicio?.slice(0, 5)} - ${item.hora_fin?.slice(0, 5)}${pausaStr}`;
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

  // Columnas para vista de Administrador
  const jornadasColumns = useMemo<DataTableColumn<BarberoScheduleRow>[]>(
    () => [
      {
        key: 'barbero',
        header: profSing,
        width: '24%',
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
        width: '38%',
        render: (row) => (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {row.primaryBlocks.length === 0 ? (
              <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontStyle: 'italic' }}>
                Sin jornada asignada aún
              </span>
            ) : (
              row.primaryBlocks.map((b, idx) => (
                <div key={`p-${idx}`} style={styles.badgePrimarySchedule}>
                  <div style={styles.badgeDaysText}>{b.daysLabel}:</div>
                  <div style={styles.badgeTimeText}>{b.timeRange}</div>
                </div>
              ))
            )}
            {row.exceptionBlocks.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.1rem' }}>
                {row.exceptionBlocks.map((b, idx) => (
                  <div key={`ex-${idx}`} style={styles.badgeExceptionSchedule}>
                    <span style={styles.exceptionPill}>Excepción</span>
                    <span style={styles.badgeDaysText}>{b.daysLabel}:</span>
                    <span style={styles.badgeTimeText}>{b.timeRange}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ),
      },
      {
        key: 'google_calendar',
        header: 'Google Calendar',
        width: '18%',
        render: (row) => (
          <div>
            {row.google_calendar_connected ? (
              <span style={styles.calendarBadgeConnected}>
                <CheckCircle2 size={13} />
                <span>Conectado</span>
              </span>
            ) : (
              <span style={styles.calendarBadgeNotConnected}>
                <span>Sin vincular</span>
              </span>
            )}
          </div>
        ),
      },
      {
        key: 'acciones',
        header: 'Acciones',
        width: '20%',
        align: 'right',
        render: (row) => (
          <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => {
                setFormData((prev) => ({ ...prev, usuario_id: row.usuario_id }));
                setIsJornadaModalOpen(true);
              }}
              style={styles.addDayBtn}
              title={`Agregar día laboral a este ${profSing.toLowerCase()}`}
            >
              <Plus size={13} />
              <span>Día</span>
            </button>
          </div>
        ),
      },
    ],
    [horarios, barberos, profSing]
  );

  return (
    <div style={styles.container}>
      {/* ===================================================================== */}
      {/* HEADER DE LA PÁGINA                                                   */}
      {/* ===================================================================== */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>
            {isBarberRole ? 'Mi Horario y Disponibilidad ✨' : `Horarios y Turnos de ${profPlur}`}
          </h2>
          <p style={styles.subtitle}>
            {isBarberRole
              ? 'Configura tu jornada de trabajo semanal y registra pausas o bloqueos personales de forma autónoma'
              : `Módulo Configuración • Jornadas semanales recurrentes por ${profSing.toLowerCase()} y sincronización individual`}
          </p>
        </div>

        <div style={styles.headerActions}>
          <button onClick={fetchData} style={styles.refreshBtn} type="button">
            <RefreshCw size={15} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>

          {isBarberRole ? (
            <button
              onClick={() => {
                if (activeTab === 'jornada') {
                  setFormData((prev) => ({ ...prev, usuario_id: String(currentUser?.id) }));
                  setIsJornadaModalOpen(true);
                } else {
                  setIsBloqueoModalOpen(true);
                }
              }}
              style={styles.primaryActionBtn}
              type="button"
            >
              <Plus size={16} />
              {activeTab === 'jornada' ? '+ Configurar Día' : '+ Nueva Pausa'}
            </button>
          ) : (
            <button
              onClick={() => setIsJornadaModalOpen(true)}
              style={styles.primaryActionBtn}
              type="button"
            >
              <Plus size={16} />
              + Asignar Jornada
            </button>
          )}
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

      {/* ===================================================================== */}
      {/* 1. VISTA EXCLUSIVA PARA EL ROL BARBERO (AUTÓNOMO E INDIVIDUAL)        */}
      {/* ===================================================================== */}
      {isBarberRole ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Tarjeta Individual de Perfil y Estado de Google Calendar */}
          <div style={styles.barberProfileCard}>
            <div style={styles.barberProfileLeft}>
              <div style={styles.barberAvatarCircle}>{misIniciales}</div>
              <div>
                <div style={styles.barberProfileNameRow}>
                  <span style={styles.barberProfileName}>{miNombreBarbero}</span>
                  <span style={styles.barberRolePill}>{profSing}</span>
                </div>
                {miCorreoBarbero && (
                  <div style={styles.barberProfileEmail}>
                    <Mail size={13} color="#64748b" />
                    <span>{miCorreoBarbero}</span>
                  </div>
                )}
              </div>
            </div>

            <div style={styles.barberCalendarSection}>
              <div style={styles.barberCalendarStatusBlock}>
                <span style={styles.barberCalendarLabel}>Google Calendar</span>
                {miGoogleConnected ? (
                  <span style={styles.calendarBadgeConnected}>
                    <CheckCircle2 size={13} />
                    <span>Sincronizado</span>
                  </span>
                ) : (
                  <span style={styles.calendarBadgeNotConnected}>
                    <span>Sin vincular</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleConnectGoogleCalendar}
                style={miGoogleConnected ? styles.reconnectCalBtn : styles.connectCalBtn}
              >
                <Calendar size={14} />
                <span>{miGoogleConnected ? 'Reconectar Calendar' : 'Vincular Google Calendar'}</span>
                <ExternalLink size={12} />
              </button>
            </div>
          </div>

          {/* Selector de Pestañas de Disponibilidad */}
          <div style={styles.tabsContainer}>
            <button
              type="button"
              onClick={() => setActiveTab('jornada')}
              style={{
                ...styles.tabBtn,
                ...(activeTab === 'jornada' ? styles.tabBtnActive : {}),
              }}
            >
              <Clock size={16} />
              <span>Mi Jornada Semanal</span>
              <span
                style={{
                  ...styles.tabBadge,
                  backgroundColor: activeTab === 'jornada' ? 'rgba(255,255,255,0.25)' : '#e2e8f0',
                  color: activeTab === 'jornada' ? '#ffffff' : '#475569',
                }}
              >
                {misHorariosPorDia.size} / 7 días
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('bloqueos')}
              style={{
                ...styles.tabBtn,
                ...(activeTab === 'bloqueos' ? styles.tabBtnActive : {}),
              }}
            >
              <PauseCircle size={16} />
              <span>Pausas y Excepciones Puntuales</span>
              <span
                style={{
                  ...styles.tabBadge,
                  backgroundColor: activeTab === 'bloqueos' ? 'rgba(255,255,255,0.25)' : '#e2e8f0',
                  color: activeTab === 'bloqueos' ? '#ffffff' : '#475569',
                }}
              >
                {bloqueos.length} activas
              </span>
            </button>
          </div>

          {/* CONTENIDO PESTAÑA 1: MI JORNADA SEMANAL (7 DÍAS) */}
          {activeTab === 'jornada' && (
            <div style={styles.daysGrid}>
              {[1, 2, 3, 4, 5, 6, 7].map((numDia) => {
                const nombreDia = DIAS[numDia - 1];
                const horarioDia = misHorariosPorDia.get(numDia);
                const isActivo = Boolean(horarioDia);

                return (
                  <div
                    key={`dia-${numDia}`}
                    style={{
                      ...styles.dayCard,
                      border: isActivo ? '1px solid #bfdbfe' : '1px dashed #cbd5e1',
                      backgroundColor: isActivo ? '#ffffff' : '#f8fafc',
                    }}
                  >
                    <div style={styles.dayCardHeader}>
                      <div>
                        <span style={styles.dayName}>{nombreDia}</span>
                        <div style={{ marginTop: 2 }}>
                          {isActivo ? (
                            <span style={styles.dayStatusActive}>Laborable</span>
                          ) : (
                            <span style={styles.dayStatusInactive}>Día Libre</span>
                          )}
                        </div>
                      </div>

                      {isActivo ? (
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setFormData({
                                usuario_id: String(currentUser?.id),
                                hora_inicio: horarioDia!.hora_inicio?.slice(0, 5) || '09:00',
                                hora_fin: horarioDia!.hora_fin?.slice(0, 5) || '19:00',
                                incluir_pausa: Boolean(horarioDia!.pausa_inicio && horarioDia!.pausa_fin),
                                pausa_inicio: horarioDia!.pausa_inicio?.slice(0, 5) || '13:00',
                                pausa_fin: horarioDia!.pausa_fin?.slice(0, 5) || '14:00',
                              });
                              setDiasSeleccionadosJornada([numDia]);
                              setIsJornadaModalOpen(true);
                            }}
                            title="Editar horario y almuerzo de este día"
                            style={styles.editDayBtn}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteHorario(horarioDia!)}
                            title="Eliminar turno de este día"
                            style={styles.deleteDayBtn}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setFormData({
                              usuario_id: String(currentUser?.id),
                              hora_inicio: '09:00',
                              hora_fin: '19:00',
                              incluir_pausa: true,
                              pausa_inicio: '13:00',
                              pausa_fin: '14:00',
                            });
                            setDiasSeleccionadosJornada([numDia]);
                            setIsJornadaModalOpen(true);
                          }}
                          style={styles.activateDayBtn}
                          title="Activar horario en este día"
                        >
                          <Plus size={14} /> Activar
                        </button>
                      )}
                    </div>

                    <div style={styles.dayCardBody}>
                      {isActivo ? (
                        <>
                          <div style={styles.activeHoursBox}>
                            <Clock size={16} color="#2563eb" />
                            <span style={styles.hoursRangeText}>
                              {horarioDia!.hora_inicio?.slice(0, 5)} - {horarioDia!.hora_fin?.slice(0, 5)}
                            </span>
                          </div>
                          {horarioDia!.pausa_inicio && horarioDia!.pausa_fin && (
                            <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', color: '#b45309', backgroundColor: '#fef3c7', padding: '0.25rem 0.5rem', borderRadius: '6px', fontWeight: 600 }}>
                              <span>🍽️ Almuerzo: {horarioDia!.pausa_inicio.slice(0, 5)} - {horarioDia!.pausa_fin.slice(0, 5)}</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <p style={styles.inactiveNoticeText}>
                          No estás disponible para reservas este día.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* CONTENIDO PESTAÑA 2: EXCEPCIONES Y PAUSAS PUNTUALES */}
          {activeTab === 'bloqueos' && (
            <div style={styles.bloqueosSection}>
              <div style={styles.bloqueosHeaderRow}>
                <div>
                  <h3 style={styles.sectionTitle}>Mis Pausas y Bloqueos de Horario</h3>
                  <p style={styles.sectionSubtitle}>
                    Bloquea rangos de horas para almuerzo, citas médicas o trámites sin que te reserven citas
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBloqueoModalOpen(true)}
                  style={styles.addBloqueoBtn}
                >
                  <Plus size={15} /> Nueva Pausa / Bloqueo
                </button>
              </div>

              {bloqueos.length > 0 ? (
                <div style={styles.bloqueosTableWrapper}>
                  <table style={styles.table}>
                    <thead>
                      <tr style={styles.trHead}>
                        <th style={styles.th}>Fecha</th>
                        <th style={styles.th}>Horario de Pausa</th>
                        <th style={styles.th}>Motivo / Notas</th>
                        <th style={styles.th}>Estado</th>
                        <th style={{ ...styles.th, textAlign: 'right' }}>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bloqueos.map((b) => (
                        <tr key={b.id} style={styles.tr}>
                          <td style={styles.td}>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>
                              {b.fecha}
                            </div>
                          </td>
                          <td style={styles.td}>
                            <div style={styles.timeBadge}>
                              <Clock size={13} />
                              {b.hora_inicio?.slice(0, 5)} - {b.hora_fin?.slice(0, 5)}
                            </div>
                          </td>
                          <td style={styles.td}>
                            <span style={{ color: '#475569' }}>
                              {b.notas || 'Pausa / Descanso puntual'}
                            </span>
                          </td>
                          <td style={styles.td}>
                            <span style={styles.bloqueoTag}>BLOQUEO ACTIVO</span>
                          </td>
                          <td style={{ ...styles.td, textAlign: 'right' }}>
                            <button
                              type="button"
                              onClick={() => handleDeleteBloqueo(String(b.id), b.fecha)}
                              style={styles.deleteBloqueoBtn}
                              title="Desbloquear horario"
                            >
                              <Trash2 size={14} /> Desbloquear
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={styles.emptyState}>
                  <PauseCircle size={40} color="#94a3b8" />
                  <p style={{ marginTop: 12, fontWeight: 600, color: '#475569' }}>
                    No tienes pausas o bloqueos puntuales registrados
                  </p>
                  <p style={{ margin: '4px 0 16px', color: '#64748b', fontSize: 13 }}>
                    Si necesitas salir antes o tomar un descanso especial, agrégalo aquí.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsBloqueoModalOpen(true)}
                    style={styles.primaryActionBtn}
                  >
                    + Registrar Primera Pausa
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* =================================================================== */
        /* 2. VISTA GLOBAL PARA ADMIN / OWNER (TABLA DE TODOS LOS ESPECIALISTAS) */
        /* =================================================================== */
        <DataTable<BarberoScheduleRow>
          title={`Jornadas Semanales por ${profSing}`}
          subtitle={`${consolidatedHorarios.length} ${profPlur.toLowerCase()} registrados (${horarios.length} turnos diarios en total)`}
          icon={<Clock size={20} color="#2563eb" />}
          iconBgColor="#eff6ff"
          subHeaderBanner={
            <div style={styles.barberosBar}>
              <Users size={16} color="#64748b" />
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                {profPlur} Activos en Turno:{' '}
                {barberos.map((b) => b.nombre_completo || b.nombre).join(', ') || `Sin ${profPlur.toLowerCase()}`}
              </span>
            </div>
          }
          data={consolidatedHorarios}
          columns={jornadasColumns}
          rowKey={(row) => row.usuario_id}
          searchPlaceholder={`Buscar por ${profSing.toLowerCase()}, día o rango horario...`}
          searchMatcher={(row, q) => row.searchText.includes(q)}
          loading={loading}
          emptyIcon={<Clock size={40} color="#94a3b8" />}
          emptyMessage='No hay turnos semanales registrados aún. Haz clic en "+ Asignar Jornada" para configurar uno.'
        />
      )}

      {/* ===================================================================== */}
      {/* MODAL 1: ASIGNAR / MODIFICAR JORNADA SEMANAL (CON ALMUERZO INTEGRADO) */}
      {/* ===================================================================== */}
      <Modal
        isOpen={isJornadaModalOpen}
        onClose={() => setIsJornadaModalOpen(false)}
        title={isBarberRole ? 'Configurar Mi Horario de Jornada' : 'Asignar Jornada Semanal'}
        subtitle="Define la jornada laboral y franja de almuerzo recurrente aplicable a los días seleccionados"
        icon={<Clock size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="540px"
      >
        <form onSubmit={handleSaveHorario} style={styles.form}>
          {/* Selección de Especialista (Visible solo para administradores) */}
          {!isBarberRole ? (
            <div style={styles.formGroup}>
              <label style={styles.label}>{profSing} *</label>
              <SearchableSelect
                options={barberos.map((b) => ({
                  value: String(b.id),
                  label: `${b.nombre_completo || b.nombre} (${b.correo || b.email || 'Sin correo'})`,
                }))}
                value={formData.usuario_id}
                onChange={(val) => setFormData({ ...formData, usuario_id: val })}
                placeholder={`Seleccionar ${profSing.toLowerCase()}...`}
                required
              />
            </div>
          ) : (
            <div style={styles.barberoAutonomoBanner}>
              <Info size={16} color="#2563eb" />
              <span>
                Configurando tu propia disponibilidad personal: <strong>{currentUser?.nombre}</strong>
              </span>
            </div>
          )}

          {/* Días de la semana con selección masiva */}
          <div style={styles.formGroup}>
            <div style={styles.recurringHeader}>
              <label style={{ ...styles.label, margin: 0 }}>
                Días de la Semana a Configurar *
              </label>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button
                  type="button"
                  onClick={() => seleccionarDiasJornadaRapido('LUN_A_VIE')}
                  style={styles.quickDayBtn}
                >
                  Lun a Vie
                </button>
                <button
                  type="button"
                  onClick={() => seleccionarDiasJornadaRapido('LUN_A_SAB')}
                  style={styles.quickDayBtn}
                >
                  Lun a Sáb
                </button>
                <button
                  type="button"
                  onClick={() => seleccionarDiasJornadaRapido('TODOS')}
                  style={styles.quickDayBtn}
                >
                  Todos
                </button>
              </div>
            </div>

            {/* Checkboxes interactivos de días */}
            <div style={styles.modalDaysGrid}>
              {DIAS_SEMANA_OPCIONES.map((d) => {
                const isSelected = diasSeleccionadosJornada.includes(d.dia);
                return (
                  <button
                    key={d.dia}
                    type="button"
                    onClick={() => toggleDiaJornada(d.dia)}
                    style={{
                      ...styles.dayCheckboxBtn,
                      ...(isSelected ? styles.dayCheckboxBtnSelected : {}),
                    }}
                    title={d.fullLabel}
                  >
                    <div
                      style={{
                        ...styles.customCheckboxIndicator,
                        ...(isSelected ? styles.customCheckboxIndicatorActive : {}),
                      }}
                    >
                      {isSelected && <Check size={12} strokeWidth={3} color="#ffffff" />}
                    </div>
                    <span style={{ fontWeight: isSelected ? 700 : 500 }}>{d.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Horario de la Jornada */}
          <div style={styles.row}>
            <div style={{ ...styles.formGroup, flex: 1 }}>
              <label style={styles.label}>Hora de Inicio de Jornada *</label>
              <input
                type="time"
                value={formData.hora_inicio}
                onChange={(e) => setFormData({ ...formData, hora_inicio: e.target.value })}
                style={styles.input}
                required
              />
            </div>
            <div style={{ ...styles.formGroup, flex: 1 }}>
              <label style={styles.label}>Hora de Fin de Jornada *</label>
              <input
                type="time"
                value={formData.hora_fin}
                onChange={(e) => setFormData({ ...formData, hora_fin: e.target.value })}
                style={styles.input}
                required
              />
            </div>
          </div>

          {/* Franja Integrada de Descanso / Almuerzo Recurrente */}
          <div style={styles.recurringBox}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', margin: 0 }}>
              <input
                type="checkbox"
                checked={formData.incluir_pausa}
                onChange={(e) => setFormData({ ...formData, incluir_pausa: e.target.checked })}
                style={{ width: '16px', height: '16px', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>
                🍽️ Incluir franja fija de almuerzo / descanso recurrente
              </span>
            </label>

            {formData.incluir_pausa && (
              <>
                <div style={styles.row}>
                  <div style={{ ...styles.formGroup, flex: 1 }}>
                    <label style={styles.label}>Inicio Almuerzo *</label>
                    <input
                      type="time"
                      value={formData.pausa_inicio}
                      onChange={(e) => setFormData({ ...formData, pausa_inicio: e.target.value })}
                      style={styles.input}
                      required={formData.incluir_pausa}
                    />
                  </div>
                  <div style={{ ...styles.formGroup, flex: 1 }}>
                    <label style={styles.label}>Fin Almuerzo *</label>
                    <input
                      type="time"
                      value={formData.pausa_fin}
                      onChange={(e) => setFormData({ ...formData, pausa_fin: e.target.value })}
                      style={styles.input}
                      required={formData.incluir_pausa}
                    />
                  </div>
                </div>

                {/* Atajos rápidos para almuerzo */}
                <div style={styles.chipsContainer}>
                  {[
                    { label: '🍽️ 13:00 a 14:00', ini: '13:00', fin: '14:00' },
                    { label: '🍽️ 12:00 a 13:00', ini: '12:00', fin: '13:00' },
                    { label: '🍽️ 14:00 a 15:00', ini: '14:00', fin: '15:00' },
                  ].map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() =>
                        setFormData({ ...formData, pausa_inicio: s.ini, pausa_fin: s.fin })
                      }
                      style={styles.chipBtn}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div style={styles.modalActions}>
            <button
              type="button"
              onClick={() => setIsJornadaModalOpen(false)}
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              {submitting
                ? 'Guardando...'
                : `Guardar Jornada (${diasSeleccionadosJornada.length} días)`}
            </button>
          </div>
        </form>
      </Modal>

      {/* ===================================================================== */}
      {/* MODAL 2: REGISTRAR EXCEPCIÓN PUNTUAL (BARBERO)                        */}
      {/* ===================================================================== */}
      <Modal
        isOpen={isBloqueoModalOpen}
        onClose={() => setIsBloqueoModalOpen(false)}
        title="Registrar Excepción Puntual de Horario"
        subtitle="Inhabilita una franja en una fecha específica (citas médicas, permisos, calamidades)"
        icon={<PauseCircle size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="500px"
      >
        <form onSubmit={handleSaveBloqueo} style={styles.form}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Fecha Puntual *</label>
            <input
              type="date"
              value={bloqueoData.fecha}
              min={hoyEnBogota()}
              onChange={(e) => setBloqueoData({ ...bloqueoData, fecha: e.target.value })}
              style={styles.input}
              required
            />
            <span style={styles.helperText}>
              Se aplicará exclusivamente al día seleccionado.
            </span>
          </div>

          <div style={styles.row}>
            <div style={{ ...styles.formGroup, flex: 1 }}>
              <label style={styles.label}>Hora Inicio *</label>
              <input
                type="time"
                value={bloqueoData.hora_inicio}
                onChange={(e) => setBloqueoData({ ...bloqueoData, hora_inicio: e.target.value })}
                style={styles.input}
                required
              />
            </div>
            <div style={{ ...styles.formGroup, flex: 1 }}>
              <label style={styles.label}>Hora Fin *</label>
              <input
                type="time"
                value={bloqueoData.hora_fin}
                onChange={(e) => setBloqueoData({ ...bloqueoData, hora_fin: e.target.value })}
                style={styles.input}
                required
              />
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Motivo o Razón (Opcional)</label>
            <input
              type="text"
              placeholder="Ej. Cita médica, trámite personal, calamidad doméstica"
              value={bloqueoData.notas}
              onChange={(e) => setBloqueoData({ ...bloqueoData, notas: e.target.value })}
              style={styles.input}
            />
            {/* Chips de sugerencias rápidas */}
            <div style={styles.chipsContainer}>
              {[
                '🏥 Cita médica',
                '🚗 Trámite personal',
                '⚠️ Calamidad / Permiso',
                '💈 Mantenimiento de puesto',
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setBloqueoData({ ...bloqueoData, notas: chip })}
                  style={styles.chipBtn}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div style={styles.infoBanner}>
            <Info size={16} color="#0284c7" style={{ flexShrink: 0, marginTop: '1px' }} />
            <span style={{ fontSize: '0.78rem', color: '#0369a1', lineHeight: '1.35' }}>
              <strong>Nota:</strong> Para el horario de almuerzo o descansos fijos de cada semana, configúralos en <em>"Asignar Jornada Semanal"</em>.
            </span>
          </div>

          <div style={styles.modalActions}>
            <button
              type="button"
              onClick={() => setIsBloqueoModalOpen(false)}
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              {submitting ? 'Registrando...' : 'Registrar Excepción Puntual'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '24px',
    maxWidth: '1360px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    backgroundColor: '#f8fafc',
    minHeight: '100%',
    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
    paddingBottom: '16px',
    borderBottom: '1px solid #e2e8f0',
  },
  title: {
    fontSize: '1.55rem',
    fontWeight: 800,
    color: '#0f172a',
    margin: 0,
    letterSpacing: '-0.02em',
  },
  subtitle: {
    fontSize: '0.88rem',
    color: '#64748b',
    marginTop: '4px',
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  refreshBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '7px 14px',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    color: '#334155',
    fontWeight: 600,
    fontSize: '0.85rem',
    cursor: 'pointer',
    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
  },
  primaryActionBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 16px',
    backgroundColor: '#2563eb',
    border: 'none',
    borderRadius: '8px',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: '0.85rem',
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
  },
  successBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: '#f0fdf4',
    border: '1px solid #bbf7d0',
    padding: '12px 16px',
    borderRadius: '8px',
    color: '#15803d',
    fontSize: '0.88rem',
    fontWeight: 500,
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    padding: '12px 16px',
    borderRadius: '8px',
    color: '#991b1b',
    fontSize: '0.88rem',
  },
  tabsContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    borderBottom: '1px solid #e2e8f0',
    paddingBottom: '8px',
  },
  tabBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 16px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  tabBtnActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
    color: '#ffffff',
  },
  tabBadge: {
    fontSize: '0.72rem',
    fontWeight: 700,
    padding: '2px 7px',
    borderRadius: '9999px',
  },
  daysGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '16px',
  },
  dayCard: {
    borderRadius: '12px',
    padding: '18px 20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
  },
  dayCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  dayName: {
    fontSize: '1.05rem',
    fontWeight: 800,
    color: '#0f172a',
  },
  dayStatusActive: {
    display: 'inline-block',
    fontSize: '0.72rem',
    fontWeight: 700,
    color: '#15803d',
    backgroundColor: '#dcfce7',
    padding: '2px 6px',
    borderRadius: '4px',
  },
  dayStatusInactive: {
    display: 'inline-block',
    fontSize: '0.72rem',
    fontWeight: 600,
    color: '#64748b',
    backgroundColor: '#f1f5f9',
    padding: '2px 6px',
    borderRadius: '4px',
  },
  deleteDayBtn: {
    backgroundColor: '#fee2e2',
    border: '1px solid #fca5a5',
    color: '#b91c1c',
    borderRadius: '6px',
    padding: '5px 8px',
    cursor: 'pointer',
  },
  activateDayBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    padding: '5px 10px',
    fontSize: '0.78rem',
    fontWeight: 600,
    color: '#2563eb',
    cursor: 'pointer',
  },
  editDayBtn: {
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#2563eb',
    borderRadius: '6px',
    padding: '5px 8px',
    fontSize: '0.74rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  dayCardBody: {
    marginTop: 'auto',
  },
  activeHoursBox: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    padding: '8px 12px',
    borderRadius: '8px',
    width: '100%',
    boxSizing: 'border-box',
  },
  hoursRangeText: {
    fontSize: '0.9rem',
    fontWeight: 800,
    color: '#1e40af',
  },
  inactiveNoticeText: {
    margin: 0,
    fontSize: '0.8rem',
    color: '#94a3b8',
    fontStyle: 'italic',
  },
  bloqueosSection: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '20px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
  },
  bloqueosHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    flexWrap: 'wrap',
    gap: '12px',
  },
  sectionTitle: {
    fontSize: '1.1rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  sectionSubtitle: {
    fontSize: '0.82rem',
    color: '#64748b',
    marginTop: '3px',
  },
  addBloqueoBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '8px 14px',
    fontSize: '0.82rem',
    fontWeight: 700,
    cursor: 'pointer',
  },
  bloqueosTableWrapper: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  trHead: {
    borderBottom: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
  },
  th: {
    padding: '10px 12px',
    fontSize: '0.72rem',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '12px',
    fontSize: '0.84rem',
    color: '#334155',
  },
  timeBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#f1f5f9',
    color: '#1e293b',
    padding: '3px 8px',
    borderRadius: '5px',
    fontSize: '0.8rem',
    fontWeight: 600,
  },
  bloqueoTag: {
    display: 'inline-block',
    backgroundColor: '#fef3c7',
    color: '#b45309',
    border: '1px solid #fde68a',
    padding: '2px 8px',
    borderRadius: '9999px',
    fontSize: '0.72rem',
    fontWeight: 700,
  },
  deleteBloqueoBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#fee2e2',
    border: '1px solid #fca5a5',
    color: '#b91c1c',
    borderRadius: '6px',
    padding: '4px 8px',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptyState: {
    textAlign: 'center',
    padding: '36px 16px',
  },
  barberosBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 12px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    marginBottom: '12px',
  },
  badgePrimarySchedule: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.85rem',
  },
  badgeDaysText: {
    fontWeight: 700,
    color: '#0f172a',
  },
  badgeTimeText: {
    color: '#2563eb',
    fontWeight: 600,
  },
  badgeExceptionSchedule: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.8rem',
    color: '#64748b',
  },
  exceptionPill: {
    backgroundColor: '#fef3c7',
    color: '#b45309',
    fontSize: '0.68rem',
    fontWeight: 700,
    padding: '1px 5px',
    borderRadius: '4px',
  },
  calendarBadgeConnected: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#dcfce7',
    color: '#15803d',
    border: '1px solid #bbf7d0',
    padding: '3px 8px',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  calendarBadgeNotConnected: {
    display: 'inline-block',
    backgroundColor: '#f1f5f9',
    color: '#94a3b8',
    padding: '3px 8px',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 600,
  },
  addDayBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#2563eb',
    borderRadius: '6px',
    padding: '4px 8px',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '0.82rem',
    fontWeight: 700,
    color: '#334155',
  },
  input: {
    padding: '9px 12px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.88rem',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
  },
  select: {
    padding: '9px 12px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.88rem',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    outline: 'none',
    width: '100%',
  },
  row: {
    display: 'flex',
    gap: '12px',
  },
  barberoAutonomoBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    padding: '10px 12px',
    borderRadius: '8px',
    fontSize: '0.85rem',
    color: '#1e40af',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '12px',
    paddingTop: '12px',
    borderTop: '1px solid #f1f5f9',
  },
  cancelBtn: {
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    padding: '8px 16px',
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#475569',
    cursor: 'pointer',
  },
  submitBtn: {
    backgroundColor: '#2563eb',
    border: 'none',
    borderRadius: '8px',
    padding: '8px 18px',
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#ffffff',
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
  },
  segmentContainer: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '0.5rem',
    backgroundColor: '#f1f5f9',
    padding: '4px',
    borderRadius: '10px',
  },
  segmentBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.45rem',
    padding: '0.55rem 0.75rem',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: 'transparent',
    color: '#64748b',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  segmentBtnActive: {
    backgroundColor: '#ffffff',
    color: '#0f172a',
    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
  },
  recurringBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '0.85rem',
  },
  recurringHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  quickDayBtn: {
    fontSize: '0.74rem',
    fontWeight: 600,
    color: '#2563eb',
    backgroundColor: '#eff6ff',
    border: '1px solid #dbeafe',
    padding: '0.25rem 0.55rem',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  modalDaysGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gap: '0.35rem',
  },
  dayCheckboxBtn: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.3rem',
    padding: '0.5rem 0.2rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '0.8rem',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  dayCheckboxBtnSelected: {
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
  },
  customCheckboxIndicator: {
    width: '18px',
    height: '18px',
    borderRadius: '4px',
    border: '1.5px solid #cbd5e1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  customCheckboxIndicatorActive: {
    borderColor: '#2563eb',
    backgroundColor: '#2563eb',
  },
  infoBanner: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.55rem',
    backgroundColor: '#f0f9ff',
    border: '1px solid #bae6fd',
    borderRadius: '8px',
    padding: '0.65rem 0.75rem',
  },
  helperText: {
    display: 'block',
    fontSize: '0.75rem',
    color: '#64748b',
    marginTop: '0.3rem',
  },
  chipsContainer: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.4rem',
    marginTop: '0.45rem',
  },
  chipBtn: {
    fontSize: '0.74rem',
    padding: '0.25rem 0.55rem',
    borderRadius: '20px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#475569',
    cursor: 'pointer',
    transition: 'all 0.1s ease',
  },
  barberProfileCard: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '1rem',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    padding: '1.1rem 1.35rem',
    boxShadow: '0 1px 4px rgba(15, 23, 42, 0.04)',
  },
  barberProfileLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.9rem',
  },
  barberAvatarCircle: {
    width: '46px',
    height: '46px',
    borderRadius: '12px',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.95rem',
    fontWeight: 800,
    letterSpacing: '-0.02em',
    flexShrink: 0,
  },
  barberProfileNameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    flexWrap: 'wrap',
  },
  barberProfileName: {
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  barberRolePill: {
    fontSize: '0.72rem',
    fontWeight: 700,
    padding: '0.18rem 0.55rem',
    borderRadius: '999px',
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
  },
  barberProfileEmail: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    fontSize: '0.83rem',
    color: '#64748b',
    marginTop: '0.2rem',
  },
  barberCalendarSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.9rem',
    flexWrap: 'wrap',
  },
  barberCalendarStatusBlock: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '0.2rem',
  },
  barberCalendarLabel: {
    fontSize: '0.72rem',
    fontWeight: 600,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  connectCalBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '9px',
    padding: '0.52rem 0.9rem',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  reconnectCalBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#f8fafc',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: '9px',
    padding: '0.52rem 0.9rem',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

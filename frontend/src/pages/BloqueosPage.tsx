import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { hoyEnBogota } from '../utils/fecha';
import { Usuario, Cita } from '../types';
import { SearchableSelect } from '../components/SearchableSelect';
import { Modal } from '../components/Modal';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { useAuth } from '../context/AuthContext';
import { isBarberUser } from '../utils/roles';
import { useRubroConfig, formatRoleDisplay } from '../utils/rubro';
import {
  Clock,
  Calendar,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  PauseCircle,
  ShieldAlert,
  Trash2,
  Info,
} from 'lucide-react';

export const BloqueosPage: React.FC = () => {
  const { currentUser } = useAuth();
  const isBarberRole = isBarberUser(currentUser);
  const { rubro } = useRubroConfig(currentUser?.tenant_id);
  const profSing = rubro.profesionalSingular || 'Especialista';

  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [bloqueos, setBloqueos] = useState<Cita[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [bloqueoData, setBloqueoData] = useState({
    barbero_id: '',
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
        api
          .getCitas(isBarberRole && currentUser?.id ? { barbero_id: String(currentUser.id) } : undefined)
          .catch(() => ({ data: [] as Cita[] })),
      ]);

      const barberosFiltrados = (resNegocio.barberos || []).filter((b) => {
        const rolUpper = (b.rol || b.rol_nombre || '').toUpperCase();
        if (rolUpper === 'SUPERADMIN') return false;
        if (isBarberRole) return String(b.id) === String(currentUser?.id);
        return true;
      });
      setBarberos(barberosFiltrados);

      const bloqueosManuales = (resCitas.data || []).filter((c) => {
        if (c.tipo_evento !== 'BLOQUEO_MANUAL') return false;
        if ((c.estado || '').toUpperCase() === 'CANCELADA') return false;
        if (isBarberRole && currentUser?.id) {
          return String(c.barbero_id) === String(currentUser.id);
        }
        return true;
      });
      setBloqueos(bloqueosManuales);

      if (barberosFiltrados.length > 0) {
        const defaultBarberoId = String(barberosFiltrados[0].id);
        setBloqueoData((prev) => ({
          ...prev,
          barbero_id: isBarberRole ? defaultBarberoId : prev.barbero_id || defaultBarberoId,
        }));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar las pausas y bloqueos de horario');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveBloqueo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!bloqueoData.barbero_id) {
      setErrorMsg(`Por favor selecciona un ${profSing.toLowerCase()} para registrar la excepción puntual.`);
      return;
    }
    if (!bloqueoData.fecha) {
      setErrorMsg('Por favor selecciona la fecha de la excepción puntual.');
      return;
    }
    if (bloqueoData.hora_inicio >= bloqueoData.hora_fin) {
      setErrorMsg('La hora de inicio debe ser anterior a la hora de fin.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createBloqueoManual(bloqueoData.barbero_id, {
        tipo: 'PUNTUAL',
        fecha: bloqueoData.fecha,
        hora_inicio: bloqueoData.hora_inicio,
        hora_fin: bloqueoData.hora_fin,
        notas: bloqueoData.notas || 'Excepción puntual / Permiso',
      });
      setSuccessMsg('Excepción puntual registrada exitosamente.');
      setIsModalOpen(false);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar la excepción puntual');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBloqueo = async (id: string, barbero: string, fecha: string) => {
    if (!window.confirm(`¿Deseas desbloquear el turno de ${barbero} para el día ${fecha}?`)) return;
    try {
      await api.deleteCita(id);
      setSuccessMsg('Pausa / Bloqueo retirado exitosamente.');
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al retirar el bloqueo');
    }
  };

  const sortedBloqueos = useMemo(() => {
    return [...bloqueos].sort((a, b) => {
      const fComp = (a.fecha || '').localeCompare(b.fecha || '');
      if (fComp !== 0) return fComp;
      return (a.hora_inicio || '').localeCompare(b.hora_inicio || '');
    });
  }, [bloqueos]);

  const columns = useMemo<DataTableColumn<Cita>[]>(
    () => [
      {
        key: 'barbero',
        header: profSing,
        render: (b) => (
          <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem' }}>
            {b.barbero_nombre || profSing}
          </span>
        ),
      },
      {
        key: 'fecha',
        header: 'Fecha',
        render: (b) => (
          <span style={styles.dayBadge}>
            <Calendar size={13} />
            {b.fecha}
          </span>
        ),
      },
      {
        key: 'rango',
        header: 'Rango Horario',
        render: (b) => (
          <span style={styles.timeTag}>
            <Clock size={14} color="#ea580c" />
            {b.hora_inicio?.slice(0, 5)} - {b.hora_fin?.slice(0, 5)}
          </span>
        ),
      },
      {
        key: 'motivo',
        header: 'Motivo',
        render: (b) => (
          <span style={{ fontSize: '0.85rem', color: '#ea580c', fontWeight: 600 }}>
            {b.notas || 'Pausa / Descanso'}
          </span>
        ),
      },
      {
        key: 'acciones',
        header: 'Acciones',
        align: 'right',
        render: (b) => (
          <button
            type="button"
            onClick={() =>
              handleDeleteBloqueo(b.id, b.barbero_nombre || `este ${profSing.toLowerCase()}`, b.fecha)
            }
            title="Desbloquear franja"
            style={styles.unblockBtn}
          >
            <Trash2 size={14} />
            <span>Desbloquear</span>
          </button>
        ),
      },
    ],
    [bloqueos, profSing]
  );

  return (
    <div style={styles.container}>
      {/* Header con botón de acción para abrir modal */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Pausas y Bloqueos de Horario</h2>
          <p style={styles.subtitle}>
            Módulo Configuración &bull; Inhabilitación de franjas puntuales para almuerzo, citas médicas o permisos
          </p>
        </div>
        <div style={styles.headerActions}>
          <button onClick={fetchData} style={styles.refreshBtn} type="button">
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            style={styles.warningActionBtn}
            type="button"
          >
            <PauseCircle size={17} />
            + Pausar / Bloquear Horario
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

      {/* Tabla con Buscador y Paginación Estándar */}
      <DataTable<Cita>
        title="Pausas y Bloqueos Activos"
        subtitle={`${sortedBloqueos.length} bloqueos manuales registrados`}
        icon={<PauseCircle size={20} color="#ea580c" />}
        iconBgColor="#ffedd5"
        data={sortedBloqueos}
        columns={columns}
        rowKey={(b) => b.id}
        searchPlaceholder={`Buscar bloqueo por ${profSing.toLowerCase()}, fecha o motivo...`}
        searchMatcher={(b, q) =>
          [b.barbero_nombre, b.fecha, b.hora_inicio, b.hora_fin, b.notas]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        loading={loading}
        emptyIcon={<PauseCircle size={40} color="#94a3b8" />}
        emptyMessage="No hay pausas ni bloqueos manuales activos programados."
      />

      {/* Modal Emergente: + Registrar Excepción Puntual / Bloqueo */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Registrar Excepción Puntual / Bloqueo"
        subtitle="Inhabilita una franja en una fecha específica (citas médicas, permisos, calamidades)"
        icon={<PauseCircle size={20} color="#ea580c" />}
        iconBgColor="#ffedd5"
        maxWidth="520px"
      >
        <form onSubmit={handleSaveBloqueo} style={styles.form}>
          {/* Selector de Especialista con Combobox / Autocompletado */}
          <div>
            <label style={styles.label}>{profSing} *</label>
            <SearchableSelect
              required
              value={bloqueoData.barbero_id}
              onChange={(val) => setBloqueoData({ ...bloqueoData, barbero_id: val })}
              placeholder={`Buscar o seleccionar ${profSing.toLowerCase()}...`}
              options={barberos.map((b) => ({
                id: String(b.id),
                label: b.nombre_completo || b.nombre || profSing,
                subLabel: formatRoleDisplay(b.rol || b.rol_nombre, profSing),
              }))}
            />
          </div>

          {/* Fecha Puntual */}
          <div>
            <label style={styles.label}>Fecha Puntual *</label>
            <input
              type="date"
              required
              min={hoyEnBogota()}
              value={bloqueoData.fecha}
              onChange={(e) => setBloqueoData({ ...bloqueoData, fecha: e.target.value })}
              style={styles.input}
            />
            <span style={styles.helperText}>
              Se aplicará exclusivamente al día seleccionado.
            </span>
          </div>

          {/* Franja Horaria: Inicio y Fin */}
          <div style={styles.formRow}>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Hora Inicio *</label>
              <input
                type="time"
                required
                value={bloqueoData.hora_inicio}
                onChange={(e) => setBloqueoData({ ...bloqueoData, hora_inicio: e.target.value })}
                style={styles.input}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Hora Fin *</label>
              <input
                type="time"
                required
                value={bloqueoData.hora_fin}
                onChange={(e) => setBloqueoData({ ...bloqueoData, hora_fin: e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          {/* Motivo / Nota y Sugerencias Rápidas */}
          <div>
            <label style={styles.label}>Motivo o Nota (Opcional)</label>
            <input
              type="text"
              placeholder="Ej. Cita médica, trámite personal, calamidad"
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
              <strong>Arquitectura limpia:</strong> Las pausas diarias recurrentes (como el almuerzo) se configuran en el módulo <strong>"Horarios y Turnos &gt; Asignar Jornada Semanal"</strong>. Este formulario es exclusivamente para excepciones puntuales y no satura la base de datos.
            </span>
          </div>

          {/* Footer del Modal */}
          <div style={styles.modalFooter}>
            <button type="button" onClick={() => setIsModalOpen(false)} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.saveBtn}>
              <ShieldAlert size={16} />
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
  warningActionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#ea580c',
    border: 'none',
    color: '#ffffff',
    padding: '0.55rem 1.15rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(234, 88, 12, 0.2)',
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
  dayBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    fontWeight: 600,
    fontSize: '0.8rem',
    padding: '0.3rem 0.65rem',
    borderRadius: '6px',
  },
  timeTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#ffffff',
    border: '1px solid #fed7aa',
    padding: '0.35rem 0.7rem',
    borderRadius: '6px',
    fontSize: '0.82rem',
    fontWeight: 600,
    color: '#c2410c',
  },
  unblockBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    backgroundColor: '#fee2e2',
    border: '1px solid #fecaca',
    color: '#dc2626',
    padding: '0.38rem 0.75rem',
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
    backgroundColor: '#ea580c',
    color: '#ffffff',
    border: 'none',
    padding: '0.65rem 1.25rem',
    borderRadius: '8px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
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
  daysGrid: {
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
    borderColor: '#ea580c',
    backgroundColor: '#fff7ed',
    color: '#c2410c',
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
    borderColor: '#ea580c',
    backgroundColor: '#ea580c',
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
};

export default BloqueosPage;

import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Usuario, Cita } from '../types';
import { SearchableSelect } from '../components/SearchableSelect';
import { Modal } from '../components/Modal';
import {
  Clock,
  Calendar,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  PauseCircle,
  ShieldAlert,
  Trash2,
} from 'lucide-react';

export const BloqueosPage: React.FC = () => {
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [bloqueos, setBloqueos] = useState<Cita[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [bloqueoData, setBloqueoData] = useState({
    barbero_id: '',
    fecha: new Date().toISOString().split('T')[0],
    hora_inicio: '13:00',
    hora_fin: '14:00',
    notas: 'Almuerzo puntual',
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [resNegocio, resCitas] = await Promise.all([
        api.getNegocio(),
        api.getCitas().catch(() => ({ data: [] as Cita[] })),
      ]);

      setBarberos(resNegocio.barberos || []);

      const bloqueosManuales = (resCitas.data || []).filter(
        (c) => c.tipo_evento === 'BLOQUEO_MANUAL' && (c.estado || '').toUpperCase() !== 'CANCELADA'
      );
      setBloqueos(bloqueosManuales);

      if (resNegocio.barberos && resNegocio.barberos.length > 0) {
        const defaultBarberoId = String(resNegocio.barberos[0].id);
        setBloqueoData((prev) => ({
          ...prev,
          barbero_id: prev.barbero_id || defaultBarberoId,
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
      setErrorMsg('Por favor selecciona un barbero para registrar la pausa o bloqueo.');
      return;
    }
    setSubmitting(true);
    try {
      await api.createBloqueoManual(bloqueoData.barbero_id, {
        fecha: bloqueoData.fecha,
        hora_inicio: bloqueoData.hora_inicio,
        hora_fin: bloqueoData.hora_fin,
        notas: bloqueoData.notas || 'Pausa / Descanso puntual',
      });
      setSuccessMsg('Pausa o bloqueo manual registrado exitosamente.');
      setIsModalOpen(false);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar el bloqueo manual');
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
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button onClick={() => setIsModalOpen(true)} style={styles.warningActionBtn}>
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

      {/* Listado a Ancho Completo (100% w-full): Pausas y Bloqueos Activos */}
      <div style={styles.fullWidthCard}>
        <div style={styles.cardHeader}>
          <div style={{ ...styles.iconCircle, backgroundColor: '#ffedd5' }}>
            <PauseCircle size={20} color="#ea580c" />
          </div>
          <div>
            <h3 style={styles.cardTitle}>Pausas y Bloqueos Activos</h3>
            <p style={styles.cardSubtitle}>{bloqueos.length} bloqueos manuales registrados</p>
          </div>
        </div>

        {bloqueos.length > 0 ? (
          <div style={styles.wideCardsGrid}>
            {bloqueos.map((b) => (
              <div
                key={b.id}
                style={{
                  ...styles.horarioRow,
                  borderLeft: '4px solid #ea580c',
                  backgroundColor: '#fffaf5',
                }}
              >
                <div style={{ ...styles.dayBadge, backgroundColor: '#ffedd5', color: '#c2410c' }}>
                  <Calendar size={13} />
                  {b.fecha}
                </div>
                <div style={{ flex: 1, minWidth: 120 }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                    {b.barbero_nombre || 'Barbero'}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#ea580c', fontWeight: 600 }}>
                    {b.notas || 'Pausa / Descanso'}
                  </div>
                </div>
                <div style={{ ...styles.timeTag, borderColor: '#fed7aa', color: '#c2410c' }}>
                  <Clock size={14} color="#ea580c" />
                  {b.hora_inicio?.slice(0, 5)} - {b.hora_fin?.slice(0, 5)}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleDeleteBloqueo(b.id, b.barbero_nombre || 'este barbero', b.fecha)
                  }
                  title="Desbloquear franja"
                  style={styles.unblockBtn}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div style={styles.emptyHorarios}>
            <PauseCircle size={40} color="#94a3b8" />
            <p style={{ marginTop: '0.75rem', color: '#64748b', fontSize: '0.9rem' }}>
              No hay pausas ni bloqueos manuales activos programados.
            </p>
          </div>
        )}
      </div>

      {/* Modal Emergente: + Pausar / Bloquear Horario */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Pausar / Bloquear Horario"
        subtitle="Inhabilita franjas puntuales (almuerzo, citas médicas, permisos)"
        icon={<PauseCircle size={20} color="#ea580c" />}
        iconBgColor="#ffedd5"
        maxWidth="520px"
      >
        <form onSubmit={handleSaveBloqueo} style={styles.form}>
          <div>
            <label style={styles.label}>Barbero *</label>
            <SearchableSelect
              required
              value={bloqueoData.barbero_id}
              onChange={(val) => setBloqueoData({ ...bloqueoData, barbero_id: val })}
              placeholder="Buscar o seleccionar barbero..."
              options={barberos.map((b) => ({
                id: String(b.id),
                label: b.nombre_completo || b.nombre || 'Barbero',
                subLabel: b.rol,
              }))}
            />
          </div>

          <div>
            <label style={styles.label}>Fecha Puntual *</label>
            <input
              type="date"
              required
              value={bloqueoData.fecha}
              onChange={(e) => setBloqueoData({ ...bloqueoData, fecha: e.target.value })}
              style={styles.input}
            />
          </div>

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

          <div>
            <label style={styles.label}>Motivo / Nota (Opcional)</label>
            <input
              type="text"
              placeholder="Ej. Almuerzo puntual, Cita médica, Permiso personal"
              value={bloqueoData.notas}
              onChange={(e) => setBloqueoData({ ...bloqueoData, notas: e.target.value })}
              style={styles.input}
            />
          </div>

          <div style={styles.modalFooter}>
            <button type="button" onClick={() => setIsModalOpen(false)} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.saveBtn}>
              <ShieldAlert size={16} />
              {submitting ? 'Registrando...' : 'Registrar Pausa / Bloqueo'}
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
  fullWidthCard: {
    width: '100%',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.5rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
    display: 'flex',
    flexDirection: 'column',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
    marginBottom: '1.25rem',
  },
  iconCircle: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  cardSubtitle: {
    margin: '0.2rem 0 0 0',
    fontSize: '0.8rem',
    color: '#64748b',
  },
  wideCardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
    gap: '0.85rem',
    width: '100%',
  },
  horarioRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.9rem 1rem',
    borderRadius: '10px',
    backgroundColor: '#f8fafc',
    border: '1px solid #f1f5f9',
    gap: '0.75rem',
  },
  dayBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    backgroundColor: '#e2e8f0',
    color: '#1e293b',
    padding: '0.35rem 0.65rem',
    borderRadius: '6px',
    fontSize: '0.76rem',
    fontWeight: 700,
    minWidth: '90px',
    justifyContent: 'center',
  },
  timeTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    fontSize: '0.85rem',
    color: '#0f172a',
    fontWeight: 700,
    backgroundColor: '#ffffff',
    padding: '0.3rem 0.65rem',
    borderRadius: '6px',
    border: '1px solid #e2e8f0',
  },
  unblockBtn: {
    background: '#fee2e2',
    border: '1px solid #fecaca',
    color: '#dc2626',
    cursor: 'pointer',
    padding: '0.35rem 0.5rem',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.15rem',
  },
  formRow: {
    display: 'flex',
    gap: '1rem',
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
    backgroundColor: '#f8fafc',
    color: '#475569',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  saveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '0.65rem 1.25rem',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptyHorarios: {
    textAlign: 'center',
    padding: '3rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
};

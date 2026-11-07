import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { HorarioBarbero, Usuario, Cita } from '../types';
import { SearchableSelect } from '../components/SearchableSelect';
import { Modal } from '../components/Modal';
import {
  Clock,
  Calendar,
  Users,
  Plus,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  PauseCircle,
  ShieldAlert,
  Trash2,
} from 'lucide-react';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export const HorariosPage: React.FC = () => {
  const [horarios, setHorarios] = useState<HorarioBarbero[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [bloqueos, setBloqueos] = useState<Cita[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [isJornadaModalOpen, setIsJornadaModalOpen] = useState(false);
  const [isBloqueoModalOpen, setIsBloqueoModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    usuario_id: '',
    dia_semana: 1,
    hora_inicio: '09:00',
    hora_fin: '19:00',
  });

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

      setHorarios(resNegocio.horarios || []);
      setBarberos(resNegocio.barberos || []);

      const bloqueosManuales = (resCitas.data || []).filter(
        (c) => c.tipo_evento === 'BLOQUEO_MANUAL' && (c.estado || '').toUpperCase() !== 'CANCELADA'
      );
      setBloqueos(bloqueosManuales);

      if (resNegocio.barberos && resNegocio.barberos.length > 0) {
        const defaultBarberoId = String(resNegocio.barberos[0].id);
        setFormData((prev) => ({
          ...prev,
          usuario_id: prev.usuario_id || defaultBarberoId,
        }));
        setBloqueoData((prev) => ({
          ...prev,
          barbero_id: prev.barbero_id || defaultBarberoId,
        }));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar horarios y bloqueos de los barberos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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
      setIsBloqueoModalOpen(false);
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
      {/* Header Superior con Botones de Acción para Abrir Modales */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Horarios y Turnos de Barberos</h2>
          <p style={styles.subtitle}>
            Módulo Configuración &bull; Jornadas semanales y gestión de pausas o bloqueos de horario
          </p>
        </div>
        <div style={styles.headerActions}>
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button onClick={() => setIsJornadaModalOpen(true)} style={styles.primaryActionBtn}>
            <Plus size={17} />
            + Asignar Jornada
          </button>
          <button onClick={() => setIsBloqueoModalOpen(true)} style={styles.warningActionBtn}>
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

      {/* Sección 1 (Ancho Completo): Grilla de Jornadas Semanales Registradas */}
      <div style={styles.fullWidthCard}>
        <div style={styles.cardHeader}>
          <div style={{ ...styles.iconCircle, backgroundColor: '#fef3c7' }}>
            <Clock size={20} color="#d97706" />
          </div>
          <div>
            <h3 style={styles.cardTitle}>Jornadas Semanales Registradas</h3>
            <p style={styles.cardSubtitle}>{horarios.length} horarios continuos configurados</p>
          </div>
        </div>

        <div style={styles.barberosBar}>
          <Users size={16} color="#64748b" />
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
            Barberos Activos en Turno:{' '}
            {barberos.map((b) => b.nombre_completo || b.nombre).join(', ') || 'Sin barberos'}
          </span>
        </div>

        {horarios.length > 0 ? (
          <div style={styles.wideCardsGrid}>
            {horarios.map((h) => {
              const diaNombre = DIAS[(h.dia_semana - 1) % 7] || `Día ${h.dia_semana}`;
              return (
                <div key={h.id} style={styles.horarioCard}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={styles.dayBadge}>
                      <Calendar size={13} />
                      {diaNombre}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                        {h.barbero_nombre || 'Barbero asignado'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        Jornada continua recurrente
                      </div>
                    </div>
                  </div>
                  <div style={styles.timeTag}>
                    <Clock size={14} color="#2563eb" />
                    {h.hora_inicio?.slice(0, 5)} - {h.hora_fin?.slice(0, 5)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={styles.emptyBox}>
            <Clock size={40} color="#94a3b8" />
            <p style={{ marginTop: '0.75rem', color: '#64748b', fontSize: '0.9rem' }}>
              No hay turnos semanales registrados aún. Haz clic en "+ Asignar Jornada" para configurar uno.
            </p>
          </div>
        )}
      </div>

      {/* Sección 2 (Ancho Completo): Lista de Pausas y Bloqueos de Horario */}
      <div style={styles.fullWidthCard}>
        <div style={styles.cardHeader}>
          <div style={{ ...styles.iconCircle, backgroundColor: '#ffedd5' }}>
            <PauseCircle size={20} color="#ea580c" />
          </div>
          <div>
            <h3 style={styles.cardTitle}>Pausas y Bloqueos de Horario Activos</h3>
            <p style={styles.cardSubtitle}>
              {bloqueos.length} franjas puntuales inhabilitadas (almuerzos, citas médicas o permisos)
            </p>
          </div>
        </div>

        {bloqueos.length > 0 ? (
          <div style={styles.wideCardsGrid}>
            {bloqueos.map((b) => (
              <div
                key={b.id}
                style={{
                  ...styles.horarioCard,
                  borderLeft: '4px solid #ea580c',
                  backgroundColor: '#fffaf5',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1 }}>
                  <div style={{ ...styles.dayBadge, backgroundColor: '#ffedd5', color: '#c2410c' }}>
                    <Calendar size={13} />
                    {b.fecha}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                      {b.barbero_nombre || 'Barbero'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#ea580c', fontWeight: 600 }}>
                      {b.notas || 'Pausa / Descanso'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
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
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={styles.emptyBox}>
            <PauseCircle size={40} color="#94a3b8" />
            <p style={{ marginTop: '0.75rem', color: '#64748b', fontSize: '0.9rem' }}>
              No hay pausas ni bloqueos manuales activos programados.
            </p>
          </div>
        )}
      </div>

      {/* Modal 1: + Asignar Jornada Semanal */}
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
                subLabel: b.rol,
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

      {/* Modal 2: + Pausar / Bloquear Horario */}
      <Modal
        isOpen={isBloqueoModalOpen}
        onClose={() => setIsBloqueoModalOpen(false)}
        title="Pausar / Bloquear Horario"
        subtitle="Inhabilita una franja puntual por almuerzo, cita médica o permiso"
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
            <button
              type="button"
              onClick={() => setIsBloqueoModalOpen(false)}
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={{ ...styles.saveBtn, backgroundColor: '#ea580c' }}
            >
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
  primaryActionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#2563eb',
    border: 'none',
    color: '#ffffff',
    padding: '0.55rem 1.15rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)',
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
  barberosBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.7rem 0.95rem',
    backgroundColor: '#f8fafc',
    borderRadius: '8px',
    marginBottom: '1.15rem',
    border: '1px solid #f1f5f9',
  },
  wideCardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
    gap: '0.85rem',
    width: '100%',
  },
  horarioCard: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.9rem 1rem',
    borderRadius: '10px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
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
    flexShrink: 0,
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
    backgroundColor: '#0f172a',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptyBox: {
    textAlign: 'center',
    padding: '2.5rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
};

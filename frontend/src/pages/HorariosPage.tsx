import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { HorarioBarbero, Usuario, Cita } from '../types';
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
  Trash2
} from 'lucide-react';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export const HorariosPage: React.FC = () => {
  const [horarios, setHorarios] = useState<HorarioBarbero[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [bloqueos, setBloqueos] = useState<Cita[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Formulario 1: Jornada de Turno Semanal Recurrente
  const [formData, setFormData] = useState({
    usuario_id: '',
    dia_semana: 1,
    hora_inicio: '09:00',
    hora_fin: '19:00',
  });

  // Formulario 2: Pausas y Bloqueos de Horario (Puntuales por fecha)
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
        api.getCitas().catch(() => ({ data: [] as Cita[] }))
      ]);

      setHorarios(resNegocio.horarios || []);
      setBarberos(resNegocio.barberos || []);

      // Filtrar citas que correspondan a bloqueos manuales activos
      const bloqueosManuales = (resCitas.data || []).filter(
        (c) => c.tipo_evento === 'BLOQUEO_MANUAL' && (c.estado || '').toUpperCase() !== 'CANCELADA'
      );
      setBloqueos(bloqueosManuales);

      if (resNegocio.barberos && resNegocio.barberos.length > 0) {
        const defaultBarberoId = String(resNegocio.barberos[0].id);
        setFormData((prev) => ({
          ...prev,
          usuario_id: prev.usuario_id || defaultBarberoId
        }));
        setBloqueoData((prev) => ({
          ...prev,
          barbero_id: prev.barbero_id || defaultBarberoId
        }));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar horarios y bloqueos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Guardar Jornada Semanal
  const handleSaveHorario = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await api.saveHorario({
        ...formData,
        dia_semana: Number(formData.dia_semana),
        hora_inicio: formData.hora_inicio.length === 5 ? `${formData.hora_inicio}:00` : formData.hora_inicio,
        hora_fin: formData.hora_fin.length === 5 ? `${formData.hora_fin}:00` : formData.hora_fin,
      });
      setSuccessMsg('Jornada semanal guardada exitosamente.');
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar la jornada de turno');
    }
  };

  // Guardar Pausa / Bloqueo Manual
  const handleSaveBloqueo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!bloqueoData.barbero_id) {
      setErrorMsg('Por favor selecciona un barbero para registrar la pausa o bloqueo.');
      return;
    }
    try {
      await api.createBloqueoManual(bloqueoData.barbero_id, {
        fecha: bloqueoData.fecha,
        hora_inicio: bloqueoData.hora_inicio,
        hora_fin: bloqueoData.hora_fin,
        notas: bloqueoData.notas || 'Pausa / Descanso puntual'
      });
      setSuccessMsg('Pausa o bloqueo manual registrado exitosamente.');
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar el bloqueo manual');
    }
  };

  // Retirar / Eliminar Bloqueo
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
      {/* Header Superior */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Horarios y Turnos de Barberos</h2>
          <p style={styles.subtitle}>
            Módulo Configuración &bull; Programación de jornadas de atención, pausas y bloqueos operativos
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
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

      {/* SECCIÓN 1: FORMULARIOS EN LÍNEA DEDICADOS */}
      <div style={styles.grid}>
        {/* Panel 1: Asignar Jornada Semanal Recurrente */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={styles.iconCircle}>
              <Plus size={20} color="#2563eb" />
            </div>
            <div>
              <h3 style={styles.cardTitle}>Asignar Jornada Semanal</h3>
              <p style={styles.cardSubtitle}>Horario continuo recurrente según día de semana</p>
            </div>
          </div>

          <form onSubmit={handleSaveHorario} style={styles.form}>
            <div>
              <label style={styles.label}>Barbero *</label>
              <select 
                required
                value={formData.usuario_id}
                onChange={(e) => setFormData({ ...formData, usuario_id: e.target.value })}
                style={styles.input}
              >
                {barberos.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.nombre_completo || b.nombre} ({b.rol})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={styles.label}>Día de la Semana *</label>
              <select 
                value={formData.dia_semana}
                onChange={(e) => setFormData({ ...formData, dia_semana: parseInt(e.target.value, 10) })}
                style={styles.input}
              >
                <option value={1}>Lunes</option>
                <option value={2}>Martes</option>
                <option value={3}>Miércoles</option>
                <option value={4}>Jueves</option>
                <option value={5}>Viernes</option>
                <option value={6}>Sábado</option>
                <option value={7}>Domingo</option>
              </select>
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

            <button type="submit" style={styles.saveBtn}>
              <Clock size={16} /> Guardar Jornada Semanal
            </button>
          </form>
        </div>

        {/* Panel 2: Pausas y Bloqueos de Horario */}
        <div style={{ ...styles.card, borderColor: '#fdba74' }}>
          <div style={styles.cardHeader}>
            <div style={{ ...styles.iconCircle, backgroundColor: '#ffedd5' }}>
              <PauseCircle size={20} color="#ea580c" />
            </div>
            <div>
              <h3 style={{ ...styles.cardTitle, color: '#c2410c' }}>Pausas y Bloqueos de Horario</h3>
              <p style={styles.cardSubtitle}>Inhabilita franjas puntuales (almuerzo, citas médicas, permisos)</p>
            </div>
          </div>

          <form onSubmit={handleSaveBloqueo} style={styles.form}>
            <div>
              <label style={styles.label}>Barbero *</label>
              <select 
                required
                value={bloqueoData.barbero_id}
                onChange={(e) => setBloqueoData({ ...bloqueoData, barbero_id: e.target.value })}
                style={styles.input}
              >
                {barberos.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.nombre_completo || b.nombre} ({b.rol})
                  </option>
                ))}
              </select>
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
                placeholder="Ej. Almuerzo puntual, Cita médica, Diligencia"
                value={bloqueoData.notas}
                onChange={(e) => setBloqueoData({ ...bloqueoData, notas: e.target.value })}
                style={styles.input}
              />
            </div>

            <button 
              type="submit" 
              style={{
                ...styles.saveBtn,
                backgroundColor: '#ea580c',
                color: '#ffffff',
              }}
            >
              <ShieldAlert size={16} /> Registrar Pausa / Bloqueo
            </button>
          </form>
        </div>
      </div>

      {/* SECCIÓN 2: LISTADOS DE JORNADAS Y BLOQUEOS ACTIVOS */}
      <div style={styles.grid}>
        {/* Listado: Jornadas Semanales Registradas */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ ...styles.iconCircle, backgroundColor: '#fef3c7' }}>
              <Clock size={20} color="#d97706" />
            </div>
            <div>
              <h3 style={styles.cardTitle}>Jornadas Semanales Registradas</h3>
              <p style={styles.cardSubtitle}>{horarios.length} horarios configurados</p>
            </div>
          </div>

          <div style={styles.barberosBar}>
            <Users size={16} color="#64748b" />
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
              Barberos en Turno: {barberos.map(b => b.nombre_completo || b.nombre).join(', ') || 'Sin barberos'}
            </span>
          </div>

          {horarios.length > 0 ? (
            <div style={styles.horariosList}>
              {horarios.map((h) => {
                const diaNombre = DIAS[(h.dia_semana - 1) % 7] || `Día ${h.dia_semana}`;
                return (
                  <div key={h.id} style={styles.horarioRow}>
                    <div style={styles.dayBadge}>
                      <Calendar size={13} />
                      {diaNombre}
                    </div>
                    <div style={{ flex: 1, fontWeight: 600, color: '#1e293b' }}>
                      {h.barbero_nombre || 'Barbero asignado'}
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
            <div style={styles.emptyHorarios}>
              <Clock size={40} color="#94a3b8" />
              <p style={{ marginTop: '0.75rem', color: '#64748b', fontSize: '0.9rem' }}>
                No hay turnos registrados aún. Usa el formulario de arriba.
              </p>
            </div>
          )}
        </div>

        {/* Listado: Pausas y Bloqueos Manuales Activos */}
        <div style={styles.card}>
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
            <div style={styles.horariosList}>
              {bloqueos.map((b) => (
                <div 
                  key={b.id} 
                  style={{
                    ...styles.horarioRow,
                    borderLeft: '4px solid #ea580c',
                    backgroundColor: '#fffaf5'
                  }}
                >
                  <div style={{ ...styles.dayBadge, backgroundColor: '#ffedd5', color: '#c2410c' }}>
                    <Calendar size={13} />
                    {b.fecha}
                  </div>
                  <div style={{ flex: 1, minWidth: 120 }}>
                    <div style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.875rem' }}>
                      {b.barbero_nombre || 'Barbero'}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#ea580c', fontWeight: 500 }}>
                      {b.notas || 'Pausa / Descanso'}
                    </div>
                  </div>
                  <div style={{ ...styles.timeTag, borderColor: '#fed7aa', color: '#c2410c' }}>
                    <Clock size={14} color="#ea580c" />
                    {b.hora_inicio?.slice(0, 5)} - {b.hora_fin?.slice(0, 5)}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteBloqueo(b.id, b.barbero_nombre || 'este barbero', b.fecha)}
                    title="Desbloquear franja"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#dc2626',
                      cursor: 'pointer',
                      padding: '4px 6px',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center'
                    }}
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
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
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
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
    gap: '1.5rem',
  },
  card: {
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
  saveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '0.7rem 1.25rem',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
    marginTop: '0.5rem',
  },
  barberosBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.65rem 0.85rem',
    backgroundColor: '#f8fafc',
    borderRadius: '8px',
    marginBottom: '1rem',
    border: '1px solid #f1f5f9',
  },
  horariosList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  horarioRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.75rem 0.85rem',
    borderRadius: '8px',
    backgroundColor: '#f8fafc',
    border: '1px solid #f1f5f9',
    gap: '0.75rem',
  },
  dayBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    backgroundColor: '#e2e8f0',
    color: '#1e293b',
    padding: '0.25rem 0.55rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: 700,
    minWidth: '85px',
  },
  timeTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    fontSize: '0.85rem',
    color: '#0f172a',
    fontWeight: 600,
    backgroundColor: '#ffffff',
    padding: '0.2rem 0.5rem',
    borderRadius: '4px',
    border: '1px solid #e2e8f0',
  },
  emptyHorarios: {
    textAlign: 'center',
    padding: '3rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
};

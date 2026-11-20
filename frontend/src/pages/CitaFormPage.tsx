import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import { hoyEnBogota } from '../utils/fecha';
import { Servicio, Usuario } from '../types';
import { SearchableSelect } from '../components/SearchableSelect';
import { Calendar, ArrowLeft, Save, AlertCircle, CheckCircle2, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isBarberUser } from '../utils/roles';
import { useRubroConfig, formatRoleDisplay } from '../utils/rubro';

const CODIGOS_PAIS = [
  { codigo: '57', label: '+57 🇨🇴' },
  { codigo: '52', label: '+52 🇲🇽' },
  { codigo: '1', label: '+1 🇺🇸' },
  { codigo: '34', label: '+34 🇪🇸' },
  { codigo: '54', label: '+54 🇦🇷' },
  { codigo: '56', label: '+56 🇨🇱' },
  { codigo: '51', label: '+51 🇵🇪' },
  { codigo: '593', label: '+593 🇪🇨' },
  { codigo: '58', label: '+58 🇻🇪' },
  { codigo: '507', label: '+507 🇵🇦' },
  { codigo: '506', label: '+506 🇨🇷' },
  { codigo: '55', label: '+55 🇧🇷' },
];

export const CitaFormPage: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { rubro } = useRubroConfig(currentUser?.tenant_id);
  const profSing = rubro.profesionalSingular || 'Especialista';

  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [codigoPais, setCodigoPais] = useState('57');

  const [formData, setFormData] = useState({
    barbero_id: '',
    servicio_id: '',
    fecha: hoyEnBogota(),
    hora_inicio: '10:00',
    hora_fin: '10:35',
    cliente_nombre: '',
    cliente_telefono: '',
    cliente_correo: '',
    notas: '',
  });

  useEffect(() => {
    Promise.all([
      api.getServicios(),
      api.getNegocio().catch(() => ({ barberos: [] }))
    ])
      .then(([servRes, negRes]) => {
        setServicios(servRes.data);
        const isBarber = isBarberUser(currentUser);
        const barberosVisibles = (negRes.barberos || []).filter((b: Usuario) => {
          const r = (b.rol || b.rol_nombre || '').toUpperCase();
          if (r === 'SUPERADMIN') return false;
          if (isBarber && currentUser?.id) return String(b.id) === String(currentUser.id);
          return true;
        });

        if (barberosVisibles.length > 0) {
          setBarberos(barberosVisibles);
          setFormData((prev) => ({
            ...prev,
            barbero_id: String(barberosVisibles[0].id),
            servicio_id: servRes.data[0]?.id || ''
          }));
        } else if (currentUser?.id) {
          setFormData((prev) => ({
            ...prev,
            barbero_id: String(currentUser.id),
            servicio_id: servRes.data[0]?.id || ''
          }));
        }
      })
      .catch((err) => setErrorMsg(err.message));
  }, [currentUser]);

  const handleServicioChange = (servicioId: string) => {
    const s = servicios.find((item) => item.id === servicioId);
    if (s && formData.hora_inicio) {
      const [h, m] = formData.hora_inicio.split(':').map(Number);
      const startMin = h * 60 + m;
      const endMin = startMin + (s.duracion_minutos || 30);
      const endH = Math.floor(endMin / 60) % 24;
      const endM = endMin % 60;
      const formattedEnd = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
      setFormData({
        ...formData,
        servicio_id: servicioId,
        hora_fin: formattedEnd,
      });
    } else {
      setFormData({ ...formData, servicio_id: servicioId });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const soloDigitos = formData.cliente_telefono.replace(/\D/g, '');
    if (soloDigitos.length > 0 && soloDigitos.length !== 10) {
      setErrorMsg('El teléfono celular debe contener exactamente 10 dígitos numéricos.');
      return;
    }

    const telefonoUnificado = soloDigitos
      ? `${codigoPais.replace(/\D/g, '')}${soloDigitos}`
      : '';

    setLoading(true);
    try {
      await api.createCita({
        ...formData,
        cliente_telefono: telefonoUnificado,
        hora_inicio: formData.hora_inicio.length === 5 ? `${formData.hora_inicio}:00` : formData.hora_inicio,
        hora_fin: formData.hora_fin.length === 5 ? `${formData.hora_fin}:00` : formData.hora_fin,
      });
      setSuccessMsg('¡Cita programada con éxito en la agenda!');
      setTimeout(() => {
        navigate('/agenda');
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al agendar la cita');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div style={styles.container}>
      {/* Cabecera */}
      <div style={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Link to="/agenda" style={styles.backBtn} title="Volver a la agenda">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h2 style={styles.title}>Agendar Nueva Cita</h2>
            <p style={styles.subtitle}>
              Módulo Operaciones & Agenda &bull; Registro directo en vista dedicada
            </p>
          </div>
        </div>
      </div>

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

      {/* Formulario */}
      <div style={styles.card}>
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.sectionTitleRow}>
            <Calendar size={20} color="#2563eb" />
            <h3 style={styles.sectionTitle}>Datos del Turno</h3>
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1.2 }}>
              <label style={styles.label}>Servicio a Realizar *</label>
              <SearchableSelect
                required
                value={formData.servicio_id}
                onChange={(val) => handleServicioChange(val)}
                placeholder="Buscar o seleccionar servicio..."
                options={servicios.map((s) => ({
                  id: s.id,
                  label: `${s.nombre} (${s.duracion_minutos}m)`,
                  subLabel: formatCurrency(Number(s.precio_referencial)),
                }))}
              />
            </div>

            <div style={{ flex: 1 }}>
              <label style={styles.label}>{profSing} Asignado *</label>
              <SearchableSelect
                required
                value={formData.barbero_id}
                onChange={(val) => setFormData({ ...formData, barbero_id: val })}
                placeholder={`Buscar o seleccionar ${profSing.toLowerCase()}...`}
                options={
                  barberos.length > 0
                    ? barberos.map((b) => ({
                        id: String(b.id),
                        label: b.nombre_completo || b.nombre || profSing,
                        subLabel: formatRoleDisplay(b.rol || b.rol_nombre, profSing),
                      }))
                    : [
                        {
                          id: String(currentUser?.id || ''),
                          label: currentUser?.nombre || `${profSing} en turno`,
                        },
                      ]
                }
              />
            </div>
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1.2 }}>
              <label style={styles.label}>Fecha de Atención *</label>
              <input 
                type="date"
                required
                value={formData.fecha}
                onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
                style={styles.input}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Hora Inicio *</label>
              <input 
                type="time"
                required
                value={formData.hora_inicio}
                onChange={(e) => setFormData({ ...formData, hora_inicio: e.target.value })}
                style={styles.input}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Hora Fin Estimada *</label>
              <input 
                type="time"
                required
                value={formData.hora_fin}
                onChange={(e) => setFormData({ ...formData, hora_fin: e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.sectionTitleRow}>
            <User size={20} color="#2563eb" />
            <h3 style={styles.sectionTitle}>Datos del Cliente</h3>
          </div>

          <div>
            <label style={styles.label}>Nombre Completo del Cliente *</label>
            <input 
              type="text"
              required
              placeholder="Ej. Carlos Mendoza"
              value={formData.cliente_nombre}
              onChange={(e) => setFormData({ ...formData, cliente_nombre: e.target.value })}
              style={styles.input}
            />
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Teléfono celular</label>
              <div style={{ display: 'flex', alignItems: 'stretch', gap: '0.5rem' }}>
                <select
                  aria-label="Indicativo de país"
                  value={codigoPais}
                  onChange={(e) => setCodigoPais(e.target.value)}
                  style={{ ...styles.input, width: '112px', flexShrink: 0, fontWeight: 600, cursor: 'pointer' }}
                >
                  {CODIGOS_PAIS.map((item) => (
                    <option key={item.codigo} value={item.codigo}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <input 
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  placeholder="3001234567"
                  value={formData.cliente_telefono}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      cliente_telefono: e.target.value.replace(/\D/g, '').slice(0, 10),
                    })
                  }
                  style={{ ...styles.input, flex: 1, minWidth: 0 }}
                />
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Correo Electrónico</label>
              <input 
                type="email"
                placeholder="cliente@ejemplo.com"
                value={formData.cliente_correo}
                onChange={(e) => setFormData({ ...formData, cliente_correo: e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          <div>
            <label style={styles.label}>Notas o Preferencias Especiales</label>
            <textarea 
              rows={3}
              placeholder={rubro.placeholderNotasCita}
              value={formData.notas}
              onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
              style={{ ...styles.input, resize: 'vertical' }}
            />
          </div>

          <div style={styles.formActions}>
            <button 
              type="button" 
              onClick={() => navigate('/agenda')} 
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button 
              type="submit" 
              disabled={loading}
              style={styles.saveBtn}
            >
              <Save size={16} /> Confirmar y Guardar Cita
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    maxWidth: '800px',
    margin: '0 auto',
    width: '100%',
  },
  header: {
    backgroundColor: '#ffffff',
    padding: '1.25rem 1.5rem',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  backBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '36px',
    height: '36px',
    borderRadius: '8px',
    backgroundColor: '#f1f5f9',
    color: '#334155',
    textDecoration: 'none',
  },
  title: {
    fontSize: '1.35rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  subtitle: {
    fontSize: '0.85rem',
    color: '#64748b',
    margin: '0.2rem 0 0 0',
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
    padding: '2rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
  },
  sectionTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    paddingBottom: '0.75rem',
    borderBottom: '1px solid #e2e8f0',
    marginTop: '0.5rem',
  },
  sectionTitle: {
    margin: 0,
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  formRow: {
    display: 'flex',
    gap: '1.25rem',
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
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '1rem',
    marginTop: '1.5rem',
    paddingTop: '1rem',
    borderTop: '1px solid #e2e8f0',
  },
  cancelBtn: {
    padding: '0.65rem 1.25rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#475569',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  saveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.65rem 1.5rem',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

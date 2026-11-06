import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Tenant } from '../types';
import { 
  Building2, 
  MapPin, 
  Phone, 
  Save, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw,
  ShieldCheck,
  Globe
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const NegocioPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    nombre_comercial: '',
    slug_url: '',
    direccion: '',
    telefono: '',
    logo_url: '',
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getNegocio();
      if (res.data) {
        setTenant(res.data);
        setFormData({
          nombre_comercial: res.data.nombre_comercial || '',
          slug_url: res.data.slug_url || '',
          direccion: res.data.direccion || '',
          telefono: res.data.telefono || '',
          logo_url: res.data.logo_url || '',
        });
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al cargar los datos de la barbería');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await api.updateNegocio(formData);
      setSuccessMsg('Datos de la barbería actualizados correctamente.');
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar los datos del negocio');
    }
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Perfil de Barbería</h2>
          <p style={styles.subtitle}>
            Módulo Configuración &bull; Información comercial, dirección y marca del establecimiento
          </p>
        </div>
        <button onClick={fetchData} style={styles.refreshBtn}>
          <RefreshCw size={16} className={loading ? 'spinning' : ''} />
          Refrescar
        </button>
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

      {/* Card Formulario */}
      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <div style={styles.iconCircle}>
            <Building2 size={22} color="#2563eb" />
          </div>
          <div>
            <h3 style={styles.cardTitle}>Datos del Establecimiento</h3>
            <p style={styles.cardSubtitle}>
              {currentUser?.tenant_id ? `Tenant ID: ${currentUser.tenant_id}` : 'Vista administrativa de Superadmin'}
            </p>
          </div>
          {tenant?.estado_cuenta && (
            <span style={{
              ...styles.accountBadge,
              backgroundColor: tenant.estado_cuenta === 'ACTIVO' ? '#dcfce7' : '#fee2e2',
              color: tenant.estado_cuenta === 'ACTIVO' ? '#15803d' : '#991b1b',
            }}>
              <ShieldCheck size={14} />
              Cuenta {tenant.estado_cuenta}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveTenant} style={styles.form}>
          <div>
            <label style={styles.label}>Nombre Comercial del Negocio *</label>
            <input 
              type="text"
              required
              value={formData.nombre_comercial}
              onChange={(e) => setFormData({ ...formData, nombre_comercial: e.target.value })}
              placeholder="Ej. BarberFlow Studio Centro"
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Slug URL (Subdominio / Enlace web) *</label>
            <div style={styles.slugWrapper}>
              <span style={styles.slugPrefix}>
                <Globe size={14} /> barberflow.app/
              </span>
              <input 
                type="text"
                required
                value={formData.slug_url}
                onChange={(e) => setFormData({ ...formData, slug_url: e.target.value.toLowerCase().replace(/\s+/g, '-') })}
                placeholder="mi-barberia"
                style={styles.slugInput}
              />
            </div>
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1.2 }}>
              <label style={styles.label}>Dirección Física</label>
              <div style={styles.inputIconWrapper}>
                <MapPin size={16} color="#94a3b8" />
                <input 
                  type="text"
                  value={formData.direccion}
                  onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                  placeholder="Calle 10 # 43-20"
                  style={styles.inputInner}
                />
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Teléfono de Contacto</label>
              <div style={styles.inputIconWrapper}>
                <Phone size={16} color="#94a3b8" />
                <input 
                  type="tel"
                  value={formData.telefono}
                  onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                  placeholder="3001234567"
                  style={styles.inputInner}
                />
              </div>
            </div>
          </div>

          <div>
            <label style={styles.label}>URL del Logo (Imagen pública)</label>
            <input 
              type="url"
              value={formData.logo_url}
              onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
              placeholder="https://images.unsplash.com/..."
              style={styles.input}
            />
          </div>

          <div style={styles.formActions}>
            <button type="submit" style={styles.saveBtn}>
              <Save size={16} /> Guardar Cambios de Barbería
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
    maxWidth: '850px',
    margin: '0 auto',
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
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    marginBottom: '1.5rem',
    paddingBottom: '1rem',
    borderBottom: '1px solid #f1f5f9',
    flexWrap: 'wrap',
  },
  iconCircle: {
    width: '46px',
    height: '46px',
    borderRadius: '10px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.2rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  cardSubtitle: {
    margin: '0.2rem 0 0 0',
    fontSize: '0.85rem',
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
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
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
  },
  slugWrapper: {
    display: 'flex',
    alignItems: 'center',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    overflow: 'hidden',
    backgroundColor: '#f8fafc',
  },
  slugPrefix: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.65rem 0.85rem',
    color: '#64748b',
    fontSize: '0.85rem',
    fontWeight: 600,
    borderRight: '1px solid #e2e8f0',
  },
  slugInput: {
    flex: 1,
    border: 'none',
    padding: '0.65rem 0.85rem',
    fontSize: '0.9rem',
    color: '#0f172a',
    outline: 'none',
    backgroundColor: '#ffffff',
  },
  inputIconWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    padding: '0 0.85rem',
    backgroundColor: '#ffffff',
  },
  inputInner: {
    flex: 1,
    border: 'none',
    padding: '0.65rem 0',
    fontSize: '0.9rem',
    color: '#0f172a',
    outline: 'none',
  },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: '1rem',
    paddingTop: '1rem',
    borderTop: '1px solid #e2e8f0',
  },
  saveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.7rem 1.5rem',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

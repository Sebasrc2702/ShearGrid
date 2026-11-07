import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Modal } from '../components/Modal';
import {
  Building2,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Unlock,
  Lock,
  PowerOff,
  MapPin,
  Phone,
} from 'lucide-react';

export const AdminTenantsPage: React.FC = () => {
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [tenantForm, setTenantForm] = useState({
    nombre_comercial: '',
    slug_url: '',
    direccion: '',
    telefono: '',
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getAdminTenants();
      setTenants(res.data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar barberías');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpdateStatus = async (
    tenantId: string,
    nuevoEstado: 'ACTIVO' | 'PAUSADO' | 'SUSPENDIDO'
  ) => {
    try {
      await api.updateTenantEstado(tenantId, nuevoEstado);
      setSuccessMsg(`Estado de suscripción actualizado a ${nuevoEstado}.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al actualizar estado del tenant');
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setTenantForm({ nombre_comercial: '', slug_url: '', direccion: '', telefono: '' });
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await api.createTenant(tenantForm);
      setSuccessMsg('Nueva barbería tenant registrada con éxito.');
      handleCloseModal();
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar la barbería');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.container}>
      {/* Header con botón primario + Nueva Barbería al lado de Refrescar */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Barberías Registradas (Multi-Tenant)</h2>
          <p style={styles.subtitle}>
            Módulo Administración &bull; Gestión de suscripciones, aislamiento de base de datos y control de accesos
          </p>
        </div>
        <div style={styles.headerActions}>
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button onClick={() => setIsModalOpen(true)} style={styles.primaryActionBtn}>
            <Plus size={17} />
            + Nueva Barbería
          </button>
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

      {/* Tabla de Barberías a Ancho Completo (100% w-full) */}
      <div style={styles.cardTable}>
        <div style={styles.cardHeader}>
          <div style={{ ...styles.iconCircle, backgroundColor: '#eff6ff' }}>
            <Building2 size={20} color="#2563eb" />
          </div>
          <div>
            <h3 style={styles.cardTitle}>Barberías Activas en la Plataforma</h3>
            <p style={styles.cardSubtitle}>{tenants.length} tenants registrados</p>
          </div>
        </div>

        <div style={styles.tableResponsive}>
          <table style={styles.table}>
            <thead>
              <tr style={styles.trHead}>
                <th style={styles.th}>Barbería</th>
                <th style={styles.th}>Slug URL</th>
                <th style={styles.th}>Ubicación / Contacto</th>
                <th style={styles.th}>Barberos</th>
                <th style={styles.th}>Servicios</th>
                <th style={styles.th}>Citas</th>
                <th style={styles.th}>Estado Cuenta</th>
                <th style={styles.th}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((t) => (
                <tr key={t.id} style={styles.tr}>
                  <td style={styles.td}>
                    <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                      {t.nombre_comercial}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.15rem' }}>
                      {t.id}
                    </div>
                  </td>
                  <td style={styles.td}>
                    <a
                      href={`/${t.slug_url}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ ...styles.slugBadge, textDecoration: 'none' }}
                    >
                      /{t.slug_url}
                    </a>
                  </td>
                  <td style={styles.td}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', fontSize: '0.8rem', color: '#475569' }}>
                      {t.direccion ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          <MapPin size={12} color="#64748b" /> {t.direccion}
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>Sin dirección</span>
                      )}
                      {t.telefono && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Phone size={12} color="#64748b" /> {t.telefono}
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={styles.td}>
                    <strong>{t.total_barberos || 0}</strong>
                  </td>
                  <td style={styles.td}>
                    <strong>{t.total_servicios || 0}</strong>
                  </td>
                  <td style={styles.td}>
                    <strong>{t.total_citas || 0}</strong>
                  </td>
                  <td style={styles.td}>
                    <span
                      style={{
                        ...styles.statusBadge,
                        backgroundColor:
                          t.estado_cuenta === 'ACTIVO'
                            ? '#dcfce7'
                            : t.estado_cuenta === 'PAUSADO'
                            ? '#fef3c7'
                            : '#fee2e2',
                        color:
                          t.estado_cuenta === 'ACTIVO'
                            ? '#15803d'
                            : t.estado_cuenta === 'PAUSADO'
                            ? '#b45309'
                            : '#991b1b',
                      }}
                    >
                      {t.estado_cuenta}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {t.estado_cuenta !== 'ACTIVO' && (
                        <button
                          onClick={() => handleUpdateStatus(t.id, 'ACTIVO')}
                          style={styles.actionPillSuccess}
                          title="Activar cuenta"
                        >
                          <Unlock size={13} /> Activar
                        </button>
                      )}
                      {t.estado_cuenta === 'ACTIVO' && (
                        <button
                          onClick={() => handleUpdateStatus(t.id, 'PAUSADO')}
                          style={styles.actionPillWarning}
                          title="Pausar por cobro"
                        >
                          <Lock size={13} /> Pausar
                        </button>
                      )}
                      {t.estado_cuenta !== 'SUSPENDIDO' && (
                        <button
                          onClick={() => handleUpdateStatus(t.id, 'SUSPENDIDO')}
                          style={styles.actionPillDanger}
                          title="Suspender acceso"
                        >
                          <PowerOff size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Emergente Centrado con Desenfoque (backdrop-blur-sm) */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Registrar Nueva Barbería"
        subtitle="Crea un nuevo espacio de trabajo aislado (Multi-Tenant)"
        icon={<Building2 size={20} color="#7c3aed" />}
        iconBgColor="#f5f3ff"
        maxWidth="520px"
      >
        <form onSubmit={handleCreateTenant} style={styles.form}>
          <div>
            <label style={styles.label}>Nombre Comercial *</label>
            <input
              type="text"
              required
              placeholder="Ej. Barbería Elite Studio"
              value={tenantForm.nombre_comercial}
              onChange={(e) => {
                const val = e.target.value;
                const slug = val
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-')
                  .replace(/^-|-$/g, '');
                setTenantForm({ ...tenantForm, nombre_comercial: val, slug_url: slug });
              }}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Slug URL (Subdominio Público) *</label>
            <input
              type="text"
              required
              placeholder="barberia-elite"
              value={tenantForm.slug_url}
              onChange={(e) => setTenantForm({ ...tenantForm, slug_url: e.target.value })}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Dirección</label>
            <input
              type="text"
              placeholder="Av. Principal # 12-34"
              value={tenantForm.direccion}
              onChange={(e) => setTenantForm({ ...tenantForm, direccion: e.target.value })}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Teléfono</label>
            <input
              type="tel"
              placeholder="3101234567"
              value={tenantForm.telefono}
              onChange={(e) => setTenantForm({ ...tenantForm, telefono: e.target.value })}
              style={styles.input}
            />
          </div>

          <div style={styles.modalFooter}>
            <button type="button" onClick={handleCloseModal} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              <Building2 size={16} />
              {submitting ? 'Creando...' : 'Crear Barbería en Plataforma'}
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
    alignItems: 'center',
    gap: '0.75rem',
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
    backgroundColor: '#7c3aed',
    border: 'none',
    color: '#ffffff',
    padding: '0.55rem 1.15rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(124, 58, 237, 0.2)',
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
  cardTable: {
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
    backgroundColor: '#f5f3ff',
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
    marginTop: '0.75rem',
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
  submitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '0.65rem 1.25rem',
    backgroundColor: '#7c3aed',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  tableResponsive: {
    width: '100%',
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  trHead: {
    borderBottom: '2px solid #e2e8f0',
    backgroundColor: '#f8fafc',
  },
  th: {
    padding: '0.85rem 0.75rem',
    fontSize: '0.75rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#64748b',
    letterSpacing: '0.03em',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '0.9rem 0.75rem',
    fontSize: '0.86rem',
    color: '#334155',
    verticalAlign: 'middle',
  },
  slugBadge: {
    backgroundColor: '#f1f5f9',
    color: '#2563eb',
    padding: '0.25rem 0.55rem',
    borderRadius: '6px',
    fontWeight: 600,
    fontSize: '0.8rem',
    display: 'inline-block',
  },
  statusBadge: {
    display: 'inline-block',
    padding: '0.25rem 0.65rem',
    borderRadius: '9999px',
    fontSize: '0.74rem',
    fontWeight: 700,
  },
  actionPillSuccess: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    backgroundColor: '#dcfce7',
    border: '1px solid #86efac',
    color: '#15803d',
    padding: '0.35rem 0.65rem',
    borderRadius: '6px',
    fontSize: '0.76rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  actionPillWarning: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    backgroundColor: '#fef3c7',
    border: '1px solid #fde68a',
    color: '#b45309',
    padding: '0.35rem 0.65rem',
    borderRadius: '6px',
    fontSize: '0.76rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  actionPillDanger: {
    display: 'inline-flex',
    alignItems: 'center',
    backgroundColor: '#fee2e2',
    border: '1px solid #fecaca',
    color: '#991b1b',
    padding: '0.35rem 0.55rem',
    borderRadius: '6px',
    cursor: 'pointer',
  },
};

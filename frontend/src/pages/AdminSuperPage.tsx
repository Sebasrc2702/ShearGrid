import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Usuario } from '../types';
import { formatRoleDisplay } from '../utils/rubro';
import { 
  ShieldAlert, 
  Building2, 
  Users, 
  Plus, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Lock, 
  Unlock, 
  PowerOff
} from 'lucide-react';

export const AdminSuperPage: React.FC = () => {
  const [tenants, setTenants] = useState<any[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [activeTab, setActiveTab] = useState<'tenants' | 'usuarios'>('tenants');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal para Nueva Barbería
  const [isTenantModalOpen, setIsTenantModalOpen] = useState(false);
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
      const [tenantsRes, usersRes] = await Promise.all([
        api.getAdminTenants(),
        api.getUsuarios().catch(() => ({ data: [] }))
      ]);
      setTenants(tenantsRes.data);
      setUsuarios(usersRes.data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar datos de administración global');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpdateStatus = async (tenantId: string, nuevoEstado: 'ACTIVO' | 'PAUSADO' | 'SUSPENDIDO') => {
    try {
      await api.updateTenantEstado(tenantId, nuevoEstado);
      setSuccessMsg(`Estado de suscripción actualizado a ${nuevoEstado}.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al actualizar estado del tenant');
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await api.createTenant(tenantForm);
      setSuccessMsg('Nuevo negocio registrado con éxito.');
      setIsTenantModalOpen(false);
      setTenantForm({ nombre_comercial: '', slug_url: '', direccion: '', telefono: '' });
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar el negocio');
    }
  };

  const handleToggleUserStatus = async (userId: string | number, currentStatus: string) => {
    const nuevo = currentStatus.toLowerCase() === 'activo' ? 'inactivo' : 'activo';
    try {
      await api.toggleUsuarioEstado(userId, nuevo.toUpperCase());
      setSuccessMsg(`Estado de usuario cambiado a ${nuevo}.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al actualizar usuario');
    }
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <div style={styles.superTag}>
            <ShieldAlert size={14} /> PLATAFORMA GLOBAL
          </div>
          <h2 style={styles.title}>Tablero de Control Superadministrador</h2>
          <p style={styles.subtitle}>
            Aislamiento multi-tenant, auditoría de suscripciones y control global de usuarios
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button onClick={() => setIsTenantModalOpen(true)} style={styles.createBtn}>
            <Plus size={18} />
            Registrar Negocio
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

      {/* Tabs */}
      <div style={styles.tabBar}>
        <button 
          onClick={() => setActiveTab('tenants')}
          style={{
            ...styles.tabBtn,
            borderBottom: activeTab === 'tenants' ? '3px solid #2563eb' : '3px solid transparent',
            color: activeTab === 'tenants' ? '#2563eb' : '#64748b',
            fontWeight: activeTab === 'tenants' ? 700 : 500,
          }}
        >
          <Building2 size={18} /> Negocios Registrados ({tenants.length})
        </button>
        <button 
          onClick={() => setActiveTab('usuarios')}
          style={{
            ...styles.tabBtn,
            borderBottom: activeTab === 'usuarios' ? '3px solid #2563eb' : '3px solid transparent',
            color: activeTab === 'usuarios' ? '#2563eb' : '#64748b',
            fontWeight: activeTab === 'usuarios' ? 700 : 500,
          }}
        >
          <Users size={18} /> Usuarios Globales ({usuarios.length})
        </button>
      </div>

      {/* Vista de Tenants */}
      {activeTab === 'tenants' && (
        <div style={styles.card}>
          <div style={styles.tableResponsive}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.trHead}>
                  <th style={styles.th}>Negocio</th>
                  <th style={styles.th}>Slug URL</th>
                  <th style={styles.th}>Contacto</th>
                  <th style={styles.th}>Especialistas</th>
                  <th style={styles.th}>Citas</th>
                  <th style={styles.th}>Estado Suscripción</th>
                  <th style={styles.th}>Acción de Control</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((t) => (
                  <tr key={t.id} style={styles.tr}>
                    <td style={styles.td}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        {t.nombre_comercial}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        ID: {t.id}
                      </div>
                    </td>
                    <td style={styles.td}>
                      <span style={styles.slugBadge}>/{t.slug_url}</span>
                    </td>
                    <td style={styles.td}>
                      <div>{t.direccion || 'Sin dirección'}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{t.telefono || 'Sin teléfono'}</div>
                    </td>
                    <td style={styles.td}>
                      <strong>{t.total_barberos || 0}</strong>
                    </td>
                    <td style={styles.td}>
                      <strong>{t.total_citas || 0}</strong>
                    </td>
                    <td style={styles.td}>
                      <span style={{
                        ...styles.statusBadge,
                        backgroundColor: t.estado_cuenta === 'ACTIVO' ? '#dcfce7' : t.estado_cuenta === 'PAUSADO' ? '#fef3c7' : '#fee2e2',
                        color: t.estado_cuenta === 'ACTIVO' ? '#15803d' : t.estado_cuenta === 'PAUSADO' ? '#b45309' : '#991b1b',
                      }}>
                        {t.estado_cuenta}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        {t.estado_cuenta !== 'ACTIVO' && (
                          <button 
                            onClick={() => handleUpdateStatus(t.id, 'ACTIVO')}
                            style={styles.actionPillSuccess}
                            title="Activar cuenta"
                          >
                            <Unlock size={14} /> Activar
                          </button>
                        )}
                        {t.estado_cuenta === 'ACTIVO' && (
                          <button 
                            onClick={() => handleUpdateStatus(t.id, 'PAUSADO')}
                            style={styles.actionPillWarning}
                            title="Pausar por cobro"
                          >
                            <Lock size={14} /> Pausar
                          </button>
                        )}
                        {t.estado_cuenta !== 'SUSPENDIDO' && (
                          <button 
                            onClick={() => handleUpdateStatus(t.id, 'SUSPENDIDO')}
                            style={styles.actionPillDanger}
                            title="Suspender acceso total"
                          >
                            <PowerOff size={14} /> Suspender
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
      )}

      {/* Vista de Usuarios Globales */}
      {activeTab === 'usuarios' && (
        <div style={styles.card}>
          <div style={styles.tableResponsive}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.trHead}>
                  <th style={styles.th}>Nombre</th>
                  <th style={styles.th}>Correo Electrónico</th>
                  <th style={styles.th}>Rol</th>
                  <th style={styles.th}>Tenant ID</th>
                  <th style={styles.th}>Estado</th>
                  <th style={styles.th}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id} style={styles.tr}>
                    <td style={styles.td}>
                      <strong>{u.nombre_completo || u.nombre}</strong>
                    </td>
                    <td style={styles.td}>{u.correo || u.email}</td>
                    <td style={styles.td}>
                      <span style={styles.roleBadge}>
                        {formatRoleDisplay(u.rol || u.rol_nombre, 'Especialista')}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {u.tenant_id ? u.tenant_id.slice(0, 13) + '...' : 'Global (NULL)'}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <span style={{
                        ...styles.statusBadge,
                        backgroundColor: (u.estado || '').toLowerCase() === 'activo' ? '#dcfce7' : '#fee2e2',
                        color: (u.estado || '').toLowerCase() === 'activo' ? '#15803d' : '#991b1b',
                      }}>
                        {u.estado}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <button 
                        onClick={() => handleToggleUserStatus(u.id, u.estado)}
                        style={styles.toggleBtn}
                      >
                        {(u.estado || '').toLowerCase() === 'activo' ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Registrar Nuevo Negocio */}
      {isTenantModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalContainer}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
                Registrar Nuevo Negocio en ShearGrid
              </h3>
            </div>
            <form onSubmit={handleCreateTenant} style={styles.modalForm}>
              <div>
                <label style={styles.label}>Nombre Comercial *</label>
                <input 
                  type="text"
                  required
                  placeholder="Ej. Lumina Studio & Spa"
                  value={tenantForm.nombre_comercial}
                  onChange={(e) => {
                    const val = e.target.value;
                    const slug = val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                    setTenantForm({ ...tenantForm, nombre_comercial: val, slug_url: slug });
                  }}
                  style={styles.input}
                />
              </div>

              <div>
                <label style={styles.label}>Slug URL (Subdominio / Ruta) *</label>
                <input 
                  type="text"
                  required
                  placeholder="lumina-studio"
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
                <button 
                  type="button" 
                  onClick={() => setIsTenantModalOpen(false)}
                  style={styles.cancelBtn}
                >
                  Cancelar
                </button>
                <button type="submit" style={styles.saveBtn}>
                  Crear Negocio
                </button>
              </div>
            </form>
          </div>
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
  superTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    fontSize: '0.75rem',
    fontWeight: 800,
    color: '#7c3aed',
    marginBottom: '0.3rem',
    letterSpacing: '0.05em',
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
  createBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#7c3aed',
    border: 'none',
    color: '#ffffff',
    padding: '0.5rem 1.15rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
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
  tabBar: {
    display: 'flex',
    gap: '1rem',
    borderBottom: '1px solid #e2e8f0',
  },
  tabBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.75rem 1rem',
    background: 'transparent',
    border: 'none',
    fontSize: '0.95rem',
    cursor: 'pointer',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.25rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
  },
  tableResponsive: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  trHead: {
    borderBottom: '1px solid #e2e8f0',
  },
  th: {
    padding: '0.75rem 0.6rem',
    fontSize: '0.75rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#64748b',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '0.85rem 0.6rem',
    fontSize: '0.85rem',
    color: '#334155',
    verticalAlign: 'middle',
  },
  slugBadge: {
    backgroundColor: '#f1f5f9',
    color: '#2563eb',
    padding: '0.2rem 0.5rem',
    borderRadius: '4px',
    fontWeight: 600,
    fontSize: '0.8rem',
  },
  statusBadge: {
    display: 'inline-block',
    padding: '0.25rem 0.6rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  roleBadge: {
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    padding: '0.2rem 0.5rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  actionPillSuccess: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    backgroundColor: '#dcfce7',
    border: '1px solid #86efac',
    color: '#15803d',
    padding: '0.35rem 0.6rem',
    borderRadius: '6px',
    fontSize: '0.75rem',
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
    padding: '0.35rem 0.6rem',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  actionPillDanger: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    backgroundColor: '#fee2e2',
    border: '1px solid #fecaca',
    color: '#991b1b',
    padding: '0.35rem 0.6rem',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  toggleBtn: {
    padding: '0.35rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    fontSize: '0.75rem',
    fontWeight: 600,
    color: '#475569',
    cursor: 'pointer',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    backdropFilter: 'blur(3px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '1rem',
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '480px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
    overflow: 'hidden',
  },
  modalHeader: {
    padding: '1.25rem 1.5rem',
    borderBottom: '1px solid #e2e8f0',
  },
  modalForm: {
    padding: '1.5rem',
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
    padding: '0.6rem 0.8rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    color: '#0f172a',
    boxSizing: 'border-box',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '0.5rem',
  },
  cancelBtn: {
    padding: '0.55rem 1rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#475569',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  saveBtn: {
    padding: '0.55rem 1.25rem',
    borderRadius: '6px',
    border: 'none',
    backgroundColor: '#7c3aed',
    color: '#ffffff',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

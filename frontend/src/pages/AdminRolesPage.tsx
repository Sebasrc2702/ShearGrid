import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Rol, RolPermiso } from '../types';
import { Shield, RefreshCw, CheckCircle2, AlertCircle, Check, X } from 'lucide-react';

export const AdminRolesPage: React.FC = () => {
  const [roles, setRoles] = useState<Rol[]>([]);
  const [permisos, setPermisos] = useState<RolPermiso[]>([]);
  const [selectedRolId, setSelectedRolId] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [rolesRes, permsRes] = await Promise.all([
        api.getRoles(),
        api.getRolesPermisos()
      ]);
      setRoles(rolesRes.data);
      setPermisos(permsRes.data);
      if (rolesRes.data.length > 0 && !selectedRolId) {
        setSelectedRolId(rolesRes.data[0].id);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar matriz de roles y permisos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleTogglePermiso = async (
    id_opcion: number,
    campo: 'puede_crear' | 'puede_editar' | 'puede_consultar' | 'puede_eliminar',
    valorActual: boolean
  ) => {
    try {
      await api.updatePermiso(selectedRolId, id_opcion, { [campo]: !valorActual });
      setSuccessMsg('Permiso actualizado correctamente en la base de datos.');
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al actualizar el permiso');
    }
  };

  const rolSeleccionado = roles.find((r) => r.id === selectedRolId);
  const permisosDelRol = permisos.filter((p) => p.id_rol === selectedRolId);

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Roles y Permisos Granulares (RBAC)</h2>
          <p style={styles.subtitle}>
            Módulo Administración &bull; Matriz de acceso por rol y opción del sistema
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

      {/* Selector de Roles */}
      <div style={styles.rolesBar}>
        <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#334155' }}>
          Seleccionar Rol:
        </span>
        <div style={styles.rolesPills}>
          {roles.map((r) => (
            <button
              key={r.id}
              onClick={() => setSelectedRolId(r.id)}
              style={{
                ...styles.rolePill,
                backgroundColor: selectedRolId === r.id ? '#0f172a' : '#f8fafc',
                color: selectedRolId === r.id ? '#ffffff' : '#334155',
                borderColor: selectedRolId === r.id ? '#0f172a' : '#e2e8f0',
              }}
            >
              <Shield size={14} />
              {r.nombre}
            </button>
          ))}
        </div>
      </div>

      {/* Matriz de Permisos */}
      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <h3 style={styles.cardTitle}>
            Permisos para el Rol: <span style={{ color: '#2563eb' }}>{rolSeleccionado?.nombre}</span>
          </h3>
          <p style={styles.cardSubtitle}>
            {rolSeleccionado?.descripcion || 'Configuración de acceso modular'}
          </p>
        </div>

        <div style={styles.tableResponsive}>
          <table style={styles.table}>
            <thead>
              <tr style={styles.trHead}>
                <th style={styles.th}>Módulo</th>
                <th style={styles.th}>Opción del Sistema</th>
                <th style={{ ...styles.th, textAlign: 'center' }}>Consultar</th>
                <th style={{ ...styles.th, textAlign: 'center' }}>Crear</th>
                <th style={{ ...styles.th, textAlign: 'center' }}>Editar</th>
                <th style={{ ...styles.th, textAlign: 'center' }}>Eliminar</th>
              </tr>
            </thead>
            <tbody>
              {permisosDelRol.map((p) => (
                <tr key={`${p.id_rol}-${p.id_opcion}`} style={styles.tr}>
                  <td style={styles.td}>
                    <span style={styles.moduleTag}>{p.modulo_nombre}</span>
                  </td>
                  <td style={styles.td}>
                    <strong>{p.opcion_nombre}</strong>
                  </td>
                  <td style={{ ...styles.td, textAlign: 'center' }}>
                    <button
                      onClick={() => handleTogglePermiso(p.id_opcion, 'puede_consultar', p.puede_consultar)}
                      style={{
                        ...styles.permBtn,
                        backgroundColor: p.puede_consultar ? '#dcfce7' : '#fee2e2',
                        color: p.puede_consultar ? '#16a34a' : '#dc2626',
                      }}
                      title="Cambiar permiso de consulta"
                    >
                      {p.puede_consultar ? <Check size={16} /> : <X size={16} />}
                    </button>
                  </td>
                  <td style={{ ...styles.td, textAlign: 'center' }}>
                    <button
                      onClick={() => handleTogglePermiso(p.id_opcion, 'puede_crear', p.puede_crear)}
                      style={{
                        ...styles.permBtn,
                        backgroundColor: p.puede_crear ? '#dcfce7' : '#fee2e2',
                        color: p.puede_crear ? '#16a34a' : '#dc2626',
                      }}
                      title="Cambiar permiso de creación"
                    >
                      {p.puede_crear ? <Check size={16} /> : <X size={16} />}
                    </button>
                  </td>
                  <td style={{ ...styles.td, textAlign: 'center' }}>
                    <button
                      onClick={() => handleTogglePermiso(p.id_opcion, 'puede_editar', p.puede_editar)}
                      style={{
                        ...styles.permBtn,
                        backgroundColor: p.puede_editar ? '#dcfce7' : '#fee2e2',
                        color: p.puede_editar ? '#16a34a' : '#dc2626',
                      }}
                      title="Cambiar permiso de edición"
                    >
                      {p.puede_editar ? <Check size={16} /> : <X size={16} />}
                    </button>
                  </td>
                  <td style={{ ...styles.td, textAlign: 'center' }}>
                    <button
                      onClick={() => handleTogglePermiso(p.id_opcion, 'puede_eliminar', Boolean(p.puede_eliminar))}
                      style={{
                        ...styles.permBtn,
                        backgroundColor: p.puede_eliminar ? '#dcfce7' : '#fee2e2',
                        color: p.puede_eliminar ? '#16a34a' : '#dc2626',
                      }}
                      title="Cambiar permiso de eliminación"
                    >
                      {p.puede_eliminar ? <Check size={16} /> : <X size={16} />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
  rolesBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    backgroundColor: '#ffffff',
    padding: '1rem 1.25rem',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    flexWrap: 'wrap',
  },
  rolesPills: {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap',
  },
  rolePill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.45rem 1rem',
    borderRadius: '8px',
    border: '1px solid',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.5rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
  },
  cardHeader: {
    marginBottom: '1.25rem',
    paddingBottom: '0.75rem',
    borderBottom: '1px solid #f1f5f9',
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  cardSubtitle: {
    margin: '0.2rem 0 0 0',
    fontSize: '0.85rem',
    color: '#64748b',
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
    padding: '0.75rem 0.6rem',
    fontSize: '0.85rem',
    color: '#334155',
    verticalAlign: 'middle',
  },
  moduleTag: {
    backgroundColor: '#f1f5f9',
    color: '#475569',
    padding: '0.2rem 0.5rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: 600,
  },
  permBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    border: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
};

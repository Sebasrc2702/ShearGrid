import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Usuario } from '../types';
import { SearchableSelect } from '../components/SearchableSelect';
import { Modal } from '../components/Modal';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { Users, Plus, RefreshCw, CheckCircle2, AlertCircle, UserCheck } from 'lucide-react';

export const AdminUsuariosPage: React.FC = () => {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    nombre: '',
    email: '',
    contrasena: '',
    rol: 'BARBER',
    id_rol: 3,
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getUsuarios();
      const visibles = (res.data || []).filter(
        (u) =>
          (u.rol || u.rol_nombre || '').toUpperCase() !== 'SUPERADMIN' &&
          Number(u.id_rol) !== 1
      );
      setUsuarios(visibles);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar usuarios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleToggleStatus = async (userId: string | number, currentStatus: string) => {
    const nuevo = currentStatus.toLowerCase() === 'activo' ? 'inactivo' : 'activo';
    try {
      await api.toggleUsuarioEstado(userId, nuevo.toUpperCase());
      setSuccessMsg(`Estado de usuario cambiado a ${nuevo}.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al cambiar estado');
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setForm({ nombre: '', email: '', contrasena: '', rol: 'BARBER', id_rol: 3 });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const safeRol = form.rol === 'OWNER' ? 'OWNER' : 'BARBER';
      const idRolMap: Record<string, number> = { OWNER: 2, BARBER: 3 };
      await api.createUsuario({
        nombre: form.nombre,
        email: form.email,
        contrasena: form.contrasena,
        rol: safeRol,
        id_rol: idRolMap[safeRol] || 3,
      });
      setSuccessMsg('Usuario registrado con éxito en la barbería.');
      handleCloseModal();
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al crear el usuario');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = useMemo<DataTableColumn<Usuario>[]>(
    () => [
      {
        key: 'nombre',
        header: 'Nombre Completo',
        render: (u) => (
          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
            {u.nombre_completo || u.nombre}
          </div>
        ),
      },
      {
        key: 'correo',
        header: 'Correo Electrónico',
        render: (u) => <span>{u.correo || u.email}</span>,
      },
      {
        key: 'rol',
        header: 'Rol de Sistema',
        render: (u) => <span style={styles.roleBadge}>{u.rol || u.rol_nombre}</span>,
      },
      {
        key: 'estado',
        header: 'Estado',
        render: (u) => (
          <span
            style={{
              ...styles.statusBadge,
              backgroundColor:
                (u.estado || '').toLowerCase() === 'activo' ? '#dcfce7' : '#fee2e2',
              color:
                (u.estado || '').toLowerCase() === 'activo' ? '#15803d' : '#991b1b',
            }}
          >
            {u.estado}
          </span>
        ),
      },
      {
        key: 'accion',
        header: 'Acción',
        align: 'right',
        render: (u) => (
          <button
            onClick={() => handleToggleStatus(u.id, u.estado)}
            style={styles.toggleBtn}
          >
            {(u.estado || '').toLowerCase() === 'activo' ? 'Desactivar' : 'Activar'}
          </button>
        ),
      },
    ],
    [usuarios]
  );

  return (
    <div style={styles.container}>
      {/* Header con botón primario + Nuevo Usuario al lado de Refrescar */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Usuarios Globales</h2>
          <p style={styles.subtitle}>
            Módulo Administración &bull; Gestión centralizada de credenciales, roles y activación
          </p>
        </div>
        <div style={styles.headerActions}>
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button onClick={() => setIsModalOpen(true)} style={styles.primaryActionBtn}>
            <Plus size={17} />
            + Nuevo Usuario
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

      {/* Tabla con Buscador y Paginación Estándar */}
      <DataTable<Usuario>
        title="Listado de Usuarios"
        subtitle={`${usuarios.length} cuentas registradas`}
        icon={<Users size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        data={usuarios}
        columns={columns}
        rowKey={(u) => u.id}
        searchPlaceholder="Buscar por nombre, correo, rol o estado..."
        searchMatcher={(u, q) =>
          [u.nombre_completo, u.nombre, u.correo, u.email, u.rol, u.rol_nombre, u.estado]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        loading={loading}
        emptyIcon={<Users size={40} color="#94a3b8" />}
        emptyMessage="No hay usuarios registrados en la barbería."
      />

      {/* Modal Emergente Centrado con Desenfoque (backdrop-blur-sm) */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Crear Nuevo Usuario"
        subtitle="Asigna rol y credenciales iniciales en la plataforma"
        icon={<UserCheck size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="540px"
      >
        <form onSubmit={handleCreateUser} style={styles.form}>
          <div>
            <label style={styles.label}>Nombre Completo *</label>
            <input
              type="text"
              required
              placeholder="Ej. Roberto Gómez"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Correo Electrónico *</label>
            <input
              type="email"
              required
              placeholder="usuario@barberflow.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              style={styles.input}
            />
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1.2 }}>
              <label style={styles.label}>Rol *</label>
              <SearchableSelect
                required
                value={form.rol}
                onChange={(val) => setForm({ ...form, rol: val || 'BARBER' })}
                placeholder="Buscar o seleccionar rol..."
                options={[
                  { id: 'BARBER', label: 'BARBER (Barbero)', subLabel: 'Operativo' },
                  { id: 'OWNER', label: 'OWNER (Dueño de Barbería)', subLabel: 'Administrador Local' },
                ]}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Contraseña *</label>
              <input
                type="text"
                required
                minLength={8}
                placeholder="Mínimo 8 caracteres"
                autoComplete="off"
                value={form.contrasena}
                onChange={(e) => setForm({ ...form, contrasena: e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.modalFooter}>
            <button type="button" onClick={handleCloseModal} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              <UserCheck size={16} />
              {submitting ? 'Registrando...' : 'Registrar Usuario'}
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
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  formRow: {
    display: 'flex',
    gap: '1rem',
    flexWrap: 'wrap',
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
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  roleBadge: {
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    padding: '0.25rem 0.55rem',
    borderRadius: '6px',
    fontSize: '0.76rem',
    fontWeight: 700,
  },
  statusBadge: {
    display: 'inline-block',
    padding: '0.25rem 0.65rem',
    borderRadius: '9999px',
    fontSize: '0.74rem',
    fontWeight: 700,
  },
  toggleBtn: {
    padding: '0.4rem 0.85rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    fontSize: '0.76rem',
    fontWeight: 600,
    color: '#475569',
    cursor: 'pointer',
  },
};

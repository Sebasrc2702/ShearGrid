import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Usuario, Tenant } from '../types';
import { SearchableSelect } from '../components/SearchableSelect';
import { Modal } from '../components/Modal';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { Users, Plus, RefreshCw, CheckCircle2, AlertCircle, UserCheck, Edit3, Building2 } from 'lucide-react';

export const AdminUsuariosPage: React.FC = () => {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    nombre: '',
    email: '',
    contrasena: '',
    rol: 'BARBER',
    id_rol: 3,
    tenant_id: '',
    tipo_comision: 'PORCENTAJE',
    porcentaje_barbero: 60,
    porcentaje_negocio: 40,
    alquiler_silla_fijo: 0,
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [resUsers, resTenants] = await Promise.all([
        api.getUsuarios(),
        api.getAdminTenants().catch(() => ({ data: [] as Tenant[] })),
      ]);
      const visibles = (resUsers.data || []).filter(
        (u) =>
          (u.rol || u.rol_nombre || '').toUpperCase() !== 'SUPERADMIN' &&
          Number(u.id_rol) !== 1
      );
      setUsuarios(visibles);
      setTenants(resTenants.data || []);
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

  const handleOpenCreateModal = () => {
    setEditingUserId(null);
    setForm({
      nombre: '',
      email: '',
      contrasena: '',
      rol: 'BARBER',
      id_rol: 3,
      tenant_id: '',
      tipo_comision: 'PORCENTAJE',
      porcentaje_barbero: 60,
      porcentaje_negocio: 40,
      alquiler_silla_fijo: 0,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (u: Usuario) => {
    setEditingUserId(u.id);
    const currentRol = (u.rol || u.rol_nombre || 'BARBER').toUpperCase() === 'OWNER' ? 'OWNER' : 'BARBER';
    setForm({
      nombre: u.nombre_completo || u.nombre || '',
      email: u.correo || u.email || '',
      contrasena: '',
      rol: currentRol,
      id_rol: currentRol === 'OWNER' ? 2 : 3,
      tenant_id: u.tenant_id || '',
      tipo_comision: u.tipo_comision || 'PORCENTAJE',
      porcentaje_barbero: u.porcentaje_barbero !== undefined ? Number(u.porcentaje_barbero) : 60,
      porcentaje_negocio: u.porcentaje_negocio !== undefined ? Number(u.porcentaje_negocio) : 40,
      alquiler_silla_fijo: u.alquiler_silla_fijo !== undefined ? Number(u.alquiler_silla_fijo) : 0,
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingUserId(null);
    setForm({
      nombre: '',
      email: '',
      contrasena: '',
      rol: 'BARBER',
      id_rol: 3,
      tenant_id: '',
      tipo_comision: 'PORCENTAJE',
      porcentaje_barbero: 60,
      porcentaje_negocio: 40,
      alquiler_silla_fijo: 0,
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const safeRol = form.rol === 'OWNER' ? 'OWNER' : 'BARBER';
      const idRolMap: Record<string, number> = { OWNER: 2, BARBER: 3 };

      if (editingUserId !== null) {
        await api.updateUsuario(editingUserId, {
          nombre: form.nombre,
          email: form.email,
          ...(form.contrasena.trim() ? { contrasena: form.contrasena.trim() } : {}),
          rol: safeRol,
          id_rol: idRolMap[safeRol] || 3,
          tenant_id: form.tenant_id ? form.tenant_id : null,
          tipo_comision: form.tipo_comision,
          porcentaje_barbero: form.porcentaje_barbero,
          porcentaje_negocio: form.porcentaje_negocio,
          alquiler_silla_fijo: form.alquiler_silla_fijo,
        });
        setSuccessMsg('Datos del usuario actualizados correctamente.');
      } else {
        await api.createUsuario({
          nombre: form.nombre,
          email: form.email,
          contrasena: form.contrasena,
          rol: safeRol,
          id_rol: idRolMap[safeRol] || 3,
          tenant_id: form.tenant_id ? form.tenant_id : null,
          tipo_comision: form.tipo_comision,
          porcentaje_barbero: form.porcentaje_barbero,
          porcentaje_negocio: form.porcentaje_negocio,
          alquiler_silla_fijo: form.alquiler_silla_fijo,
        });
        setSuccessMsg('Usuario registrado con éxito en la plataforma.');
      }

      handleCloseModal();
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar el usuario');
    } finally {
      setSubmitting(false);
    }
  };

  const tenantMap = useMemo(() => {
    const map: Record<string, string> = {};
    tenants.forEach((t) => {
      map[t.id] = t.nombre_comercial;
    });
    return map;
  }, [tenants]);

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
      ...(tenants.length > 0
        ? [
            {
              key: 'barberia',
              header: 'Barbería Asignada',
              render: (u: Usuario) => (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontSize: '0.82rem',
                    color: '#334155',
                    fontWeight: 600,
                  }}
                >
                  <Building2 size={13} color={u.tenant_id ? '#2563eb' : '#64748b'} />
                  {(u.tenant_id && tenantMap[u.tenant_id]) || 'Sin barbería (Independiente)'}
                </span>
              ),
            },
          ]
        : []),
      {
        key: 'rol',
        header: 'Rol de Sistema',
        render: (u) => <span style={styles.roleBadge}>{u.rol || u.rol_nombre}</span>,
      },
      {
        key: 'comision',
        header: 'Esquema de Comisión',
        render: (u) => {
          if (u.tipo_comision === 'ALQUILER_FIJO') {
            return (
              <span style={{ fontSize: '0.82rem', color: '#1e40af', fontWeight: 600 }}>
                Alquiler: ${(Number(u.alquiler_silla_fijo) || 0).toLocaleString('es-CO')}
              </span>
            );
          }
          return (
            <span style={{ fontSize: '0.82rem', color: '#15803d', fontWeight: 600 }}>
              {u.porcentaje_barbero ?? 60}% Barbero / {u.porcentaje_negocio ?? 40}% Local
            </span>
          );
        },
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
        header: 'Acciones',
        align: 'right',
        render: (u) => (
          <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
            <button
              onClick={() => handleOpenEditModal(u)}
              style={{
                ...styles.toggleBtn,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                color: '#1e293b',
              }}
            >
              <Edit3 size={13} /> Editar
            </button>
            <button
              onClick={() => handleToggleStatus(u.id, u.estado)}
              style={styles.toggleBtn}
            >
              {(u.estado || '').toLowerCase() === 'activo' ? 'Desactivar' : 'Activar'}
            </button>
          </div>
        ),
      },
    ],
    [usuarios, tenants, tenantMap]
  );

  return (
    <div style={styles.container}>
      {/* Header con botón primario + Nuevo Usuario al lado de Refrescar */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Usuarios Globales</h2>
          <p style={styles.subtitle}>
            Módulo Administración &bull; Gestión centralizada de credenciales, barberías asignadas, roles y activación
          </p>
        </div>
        <div style={styles.headerActions}>
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button onClick={handleOpenCreateModal} style={styles.primaryActionBtn}>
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
          [
            u.nombre_completo,
            u.nombre,
            u.correo,
            u.email,
            u.rol,
            u.rol_nombre,
            u.estado,
            u.tenant_id ? tenantMap[u.tenant_id] : '',
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        loading={loading}
        emptyIcon={<Users size={40} color="#94a3b8" />}
        emptyMessage="No hay usuarios registrados en la barbería."
      />

      {/* Modal Reutilizable para Crear y Editar Usuario */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingUserId !== null ? 'Editar Usuario' : 'Crear Nuevo Usuario'}
        subtitle="Asigna barbería, rol y credenciales en la plataforma"
        icon={<UserCheck size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="540px"
      >
        <form onSubmit={handleSaveUser} style={styles.form}>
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

          <div>
            <label style={styles.label}>
              Barbería Asignada (Opcional &bull; Dejar vacío si es independiente o sin asignar)
            </label>
            <SearchableSelect
              required={false}
              allowAllOption={true}
              allOptionLabel="Sin barbería asignada (Independiente / Sin asignar)"
              value={form.tenant_id}
              onChange={(val) =>
                setForm({
                  ...form,
                  tenant_id: val && val !== 'todas' ? String(val) : '',
                })
              }
              placeholder="Escribe para buscar barbería o deja sin asignar..."
              emptyMessage="No se encontraron barberías que coincidan con tu búsqueda"
              options={tenants.map((t) => ({
                id: t.id,
                value: t.id,
                label: t.nombre_comercial,
                subLabel: `/${t.slug_url}${t.direccion ? ` • ${t.direccion}` : ''}`,
                badge: t.estado_cuenta || 'ACTIVO',
                badgeColor: (t.estado_cuenta || 'ACTIVO') === 'ACTIVO' ? 'green' : 'amber',
              }))}
            />
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1.2 }}>
              <label style={styles.label}>Rol *</label>
              <SearchableSelect
                required
                value={form.rol}
                onChange={(val) => {
                  const nextRol = val || 'BARBER';
                  setForm({
                    ...form,
                    rol: nextRol,
                  });
                }}
                placeholder="Buscar o seleccionar rol..."
                options={[
                  { id: 'BARBER', label: 'BARBER (Barbero)', subLabel: 'Operativo' },
                  { id: 'OWNER', label: 'OWNER (Dueño de Barbería)', subLabel: 'Administrador Local' },
                ]}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>
                Contraseña {editingUserId !== null ? '(Opcional)' : '*'}
              </label>
              <input
                type="password"
                required={editingUserId === null}
                minLength={8}
                placeholder={editingUserId !== null ? 'Dejar vacío para mantener' : 'Mínimo 8 caracteres'}
                autoComplete="new-password"
                value={form.contrasena}
                onChange={(e) => setForm({ ...form, contrasena: e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          {/* Configuración de Compensación y Comisión */}
          <div style={styles.compensacionBox}>
            <div style={styles.compensacionHeader}>
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>
                Esquema de Compensación (Caja y Liquidación)
              </span>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Define la repartición de ingresos por servicio
              </span>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setForm({ ...form, tipo_comision: 'PORCENTAJE' })}
                style={{
                  ...styles.esquemaTabBtn,
                  backgroundColor: form.tipo_comision === 'PORCENTAJE' ? '#eff6ff' : '#f8fafc',
                  borderColor: form.tipo_comision === 'PORCENTAJE' ? '#2563eb' : '#cbd5e1',
                  color: form.tipo_comision === 'PORCENTAJE' ? '#1d4ed8' : '#475569',
                  fontWeight: form.tipo_comision === 'PORCENTAJE' ? 700 : 500,
                }}
              >
                Porcentaje de Comisión (%)
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, tipo_comision: 'ALQUILER_FIJO' })}
                style={{
                  ...styles.esquemaTabBtn,
                  backgroundColor: form.tipo_comision === 'ALQUILER_FIJO' ? '#eff6ff' : '#f8fafc',
                  borderColor: form.tipo_comision === 'ALQUILER_FIJO' ? '#2563eb' : '#cbd5e1',
                  color: form.tipo_comision === 'ALQUILER_FIJO' ? '#1d4ed8' : '#475569',
                  fontWeight: form.tipo_comision === 'ALQUILER_FIJO' ? 700 : 500,
                }}
              >
                Alquiler de Silla Fijo (COP)
              </button>
            </div>

            {form.tipo_comision === 'PORCENTAJE' ? (
              <div style={{ marginTop: '0.75rem' }}>
                {/* Presets rápidos */}
                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Preajustes:</span>
                  {[
                    { b: 60, n: 40 },
                    { b: 50, n: 50 },
                    { b: 70, n: 30 },
                    { b: 80, n: 20 },
                  ].map((preset) => (
                    <button
                      key={preset.b}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          porcentaje_barbero: preset.b,
                          porcentaje_negocio: preset.n,
                        })
                      }
                      style={{
                        ...styles.presetPill,
                        backgroundColor:
                          form.porcentaje_barbero === preset.b ? '#2563eb' : '#f1f5f9',
                        color: form.porcentaje_barbero === preset.b ? '#ffffff' : '#334155',
                      }}
                    >
                      {preset.b}/{preset.n}
                    </button>
                  ))}
                </div>

                <div style={styles.formRow}>
                  <div style={{ flex: 1 }}>
                    <label style={styles.label}>% Para el Barbero</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={form.porcentaje_barbero}
                      onChange={(e) => {
                        const val = Math.min(100, Math.max(0, Number(e.target.value)));
                        setForm({
                          ...form,
                          porcentaje_barbero: val,
                          porcentaje_negocio: 100 - val,
                        });
                      }}
                      style={styles.input}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={styles.label}>% Para la Barbería / Local</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={form.porcentaje_negocio}
                      onChange={(e) => {
                        const val = Math.min(100, Math.max(0, Number(e.target.value)));
                        setForm({
                          ...form,
                          porcentaje_negocio: val,
                          porcentaje_barbero: 100 - val,
                        });
                      }}
                      style={styles.input}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: '0.75rem' }}>
                <label style={styles.label}>Canon de Alquiler de Silla (COP)</label>
                <input
                  type="number"
                  min="0"
                  step="10000"
                  placeholder="Ej: 500000"
                  value={form.alquiler_silla_fijo}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      alquiler_silla_fijo: Math.max(0, Number(e.target.value)),
                    })
                  }
                  style={styles.input}
                />
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  En este esquema, el barbero retiene el 100% de los servicios y asume un canon periódico fijo.
                </span>
              </div>
            )}
          </div>

          <div style={styles.modalFooter}>
            <button type="button" onClick={handleCloseModal} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              <UserCheck size={16} />
              {submitting
                ? 'Guardando...'
                : editingUserId !== null
                ? 'Guardar Cambios'
                : 'Registrar Usuario'}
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
  compensacionBox: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '0.85rem',
    marginTop: '0.25rem',
  },
  compensacionHeader: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.15rem',
    marginBottom: '0.35rem',
  },
  esquemaTabBtn: {
    flex: 1,
    padding: '0.45rem 0.65rem',
    borderRadius: '6px',
    border: '1px solid',
    cursor: 'pointer',
    fontSize: '0.78rem',
    transition: 'all 0.15s ease',
  },
  presetPill: {
    padding: '0.2rem 0.5rem',
    borderRadius: '4px',
    border: 'none',
    cursor: 'pointer',
    fontSize: '0.72rem',
    fontWeight: 600,
  },
};

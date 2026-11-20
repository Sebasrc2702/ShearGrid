import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Usuario } from '../types';
import { useAuth } from '../context/AuthContext';
import { isBarberUser } from '../utils/roles';
import { useRubroConfig } from '../utils/rubro';
import { Modal } from '../components/Modal';
import { DataTable, DataTableColumn } from '../components/DataTable';
import {
  Users,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  Edit3,
  Phone,
  Mail,
  UserMinus,
  CalendarCheck,
  ShieldAlert,
  Lock,
  Percent,
  Sliders,
} from 'lucide-react';

export const PersonalPage: React.FC = () => {
  const { currentUser } = useAuth();
  const isBarber = isBarberUser(currentUser);
  const { rubro } = useRubroConfig(currentUser?.tenant_id);
  const profSing = rubro.profesionalSingular || 'Especialista';
  const profPlur = rubro.profesionalPlural || 'Especialistas';

  const [personal, setPersonal] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [unlinkTarget, setUnlinkTarget] = useState<Usuario | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    nombre: '',
    email: '',
    telefono: '',
    contrasena: '',
    rol: 'BARBER',
    tipo_comision: 'PORCENTAJE',
    porcentaje_barbero: 60,
    porcentaje_negocio: 40,
    alquiler_silla_fijo: 0,
  });

  const fetchPersonal = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getUsuarios();
      const visibles = (res.data || []).filter(
        (u) =>
          (u.rol || u.rol_nombre || '').toUpperCase() !== 'SUPERADMIN' &&
          Number(u.id_rol) !== 1
      );
      setPersonal(visibles);
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo cargar el listado de personal');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isBarber) {
      fetchPersonal();
    } else {
      setLoading(false);
    }
  }, [isBarber]);

  const handleOpenCreate = () => {
    setEditingId(null);
    setForm({
      nombre: '',
      email: '',
      telefono: '',
      contrasena: '',
      rol: 'BARBER',
      tipo_comision: 'PORCENTAJE',
      porcentaje_barbero: 60,
      porcentaje_negocio: 40,
      alquiler_silla_fijo: 0,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (u: Usuario) => {
    setEditingId(u.id);
    const currentRol = (u.rol || u.rol_nombre || 'BARBER').toUpperCase() === 'OWNER' ? 'OWNER' : 'BARBER';
    setForm({
      nombre: u.nombre_completo || u.nombre || '',
      email: u.correo || u.email || '',
      telefono: u.telefono || '',
      contrasena: '',
      rol: currentRol,
      tipo_comision: u.tipo_comision || 'PORCENTAJE',
      porcentaje_barbero: u.porcentaje_barbero !== undefined ? Number(u.porcentaje_barbero) : 60,
      porcentaje_negocio: u.porcentaje_negocio !== undefined ? Number(u.porcentaje_negocio) : 40,
      alquiler_silla_fijo: u.alquiler_silla_fijo !== undefined ? Number(u.alquiler_silla_fijo) : 0,
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setForm({
      nombre: '',
      email: '',
      telefono: '',
      contrasena: '',
      rol: 'BARBER',
      tipo_comision: 'PORCENTAJE',
      porcentaje_barbero: 60,
      porcentaje_negocio: 40,
      alquiler_silla_fijo: 0,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const safeRol = form.rol === 'OWNER' ? 'OWNER' : 'BARBER';
      const idRol = safeRol === 'OWNER' ? 2 : 3;

      if (editingId !== null) {
        await api.updateUsuario(editingId, {
          nombre: form.nombre.trim(),
          email: form.email.trim(),
          telefono: form.telefono.trim(),
          ...(form.contrasena.trim() ? { contrasena: form.contrasena.trim() } : {}),
          rol: safeRol,
          id_rol: idRol,
          tipo_comision: form.tipo_comision,
          porcentaje_barbero: Number(form.porcentaje_barbero),
          porcentaje_negocio: Number(form.porcentaje_negocio),
          alquiler_silla_fijo: Number(form.alquiler_silla_fijo),
        });
        setSuccessMsg(`Datos del ${profSing.toLowerCase()} actualizados correctamente.`);
      } else {
        await api.createUsuario({
          nombre: form.nombre.trim(),
          email: form.email.trim(),
          telefono: form.telefono.trim(),
          contrasena: form.contrasena.trim(),
          rol: safeRol,
          id_rol: idRol,
          tipo_comision: form.tipo_comision,
          porcentaje_barbero: Number(form.porcentaje_barbero),
          porcentaje_negocio: Number(form.porcentaje_negocio),
          alquiler_silla_fijo: Number(form.alquiler_silla_fijo),
        });
        setSuccessMsg(
          `${profSing} agregado al equipo. Ya puede iniciar sesión para gestionar su agenda, horarios y bloqueos.`
        );
      }

      handleCloseModal();
      setTimeout(() => setSuccessMsg(null), 5000);
      fetchPersonal();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar el registro del personal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleEstado = async (u: Usuario) => {
    if (String(u.id) === String(currentUser?.id)) {
      setErrorMsg('No puedes desactivar tu propia cuenta.');
      return;
    }
    const nextState = (u.estado || '').toLowerCase() === 'activo' ? 'INACTIVO' : 'ACTIVO';
    setErrorMsg(null);
    try {
      await api.toggleUsuarioEstado(u.id, nextState);
      setSuccessMsg(
        nextState === 'ACTIVO'
          ? `${u.nombre_completo || u.nombre} fue reactivado correctamente.`
          : `${u.nombre_completo || u.nombre} fue pausado temporalmente.`
      );
      setTimeout(() => setSuccessMsg(null), 4000);
      fetchPersonal();
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo cambiar el estado del profesional');
    }
  };

  const handleConfirmUnlink = async () => {
    if (!unlinkTarget) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await api.deleteUsuario(unlinkTarget.id);
      setSuccessMsg(
        res.message ||
          `${profSing} desvinculado del negocio de forma segura. El historial de citas pasadas permanece intacto.`
      );
      setUnlinkTarget(null);
      setTimeout(() => setSuccessMsg(null), 5000);
      fetchPersonal();
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo desvincular al especialista');
    } finally {
      setSubmitting(false);
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'SG';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  };

  const activosCount = useMemo(
    () => personal.filter((p) => (p.estado || '').toLowerCase() === 'activo').length,
    [personal]
  );

  const columns = useMemo<DataTableColumn<Usuario>[]>(
    () => [
      {
        key: 'nombre',
        header: profSing,
        render: (u) => {
          const isSelf = String(u.id) === String(currentUser?.id);
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={styles.avatarCircle}>{getInitials(u.nombre_completo || u.nombre)}</div>
              <div>
                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                  {u.nombre_completo || u.nombre}{' '}
                  {isSelf && <span style={styles.selfBadge}>Tú</span>}
                </div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontSize: '0.78rem',
                    color: '#64748b',
                    marginTop: '0.15rem',
                  }}
                >
                  <Mail size={12} />
                  <span>{u.correo || u.email}</span>
                </div>
              </div>
            </div>
          );
        },
      },
      {
        key: 'telefono',
        header: 'Teléfono',
        render: (u) => (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.86rem',
              color: u.telefono ? '#1e293b' : '#94a3b8',
              fontWeight: u.telefono ? 500 : 400,
            }}
          >
            <Phone size={13} color={u.telefono ? '#2563eb' : '#cbd5e1'} />
            <span>{u.telefono || 'No registrado'}</span>
          </div>
        ),
      },
      {
        key: 'rol',
        header: 'Rol',
        render: (u) => {
          const rolStr = (u.rol || u.rol_nombre || 'BARBER').toUpperCase();
          return (
            <span
              style={{
                ...styles.roleBadge,
                backgroundColor: rolStr === 'OWNER' ? '#fef3c7' : '#eff6ff',
                color: rolStr === 'OWNER' ? '#b45309' : '#1d4ed8',
              }}
            >
              {rolStr === 'OWNER' ? 'Administrador' : profSing}
            </span>
          );
        },
      },
      {
        key: 'comision',
        header: 'Esquema de Reparto',
        render: (u) => {
          const esFijo = u.tipo_comision === 'ALQUILER_FIJO';
          const pctB = u.porcentaje_barbero !== undefined ? Number(u.porcentaje_barbero) : 60;
          const pctN = u.porcentaje_negocio !== undefined ? Number(u.porcentaje_negocio) : 40;
          return esFijo ? (
            <span style={styles.esquemaFijoBadge}>
              Silla Fija: {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(u.alquiler_silla_fijo || 0)}
            </span>
          ) : (
            <span style={styles.esquemaPctBadge}>
              <Percent size={11} /> {pctB}% {profSing} &bull; {pctN}% {rubro.negocioSingular}
            </span>
          );
        },
      },
      {
        key: 'calendar',
        header: 'Google Calendar',
        render: (u) =>
          u.google_calendar_connected ? (
            <span style={styles.calConnectedBadge}>
              <CalendarCheck size={13} /> Sincronizado
            </span>
          ) : (
            <span style={styles.calPendingBadge}>Pendiente</span>
          ),
      },
      {
        key: 'estado',
        header: 'Estado',
        render: (u) => {
          const activo = (u.estado || '').toLowerCase() === 'activo';
          return (
            <span
              style={{
                ...styles.statusBadge,
                backgroundColor: activo ? '#dcfce7' : '#fee2e2',
                color: activo ? '#15803d' : '#991b1b',
              }}
            >
              {activo ? 'Activo' : 'Inactivo'}
            </span>
          );
        },
      },
      {
        key: 'acciones',
        header: 'Acciones',
        align: 'right',
        render: (u) => {
          const isSelf = String(u.id) === String(currentUser?.id);
          const activo = (u.estado || '').toLowerCase() === 'activo';
          return (
            <div style={{ display: 'inline-flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => handleOpenEdit(u)}
                style={styles.actionBtn}
                title="Editar datos"
              >
                <Edit3 size={13} /> Editar
              </button>
              {!isSelf && (
                <>
                  <button
                    type="button"
                    onClick={() => handleToggleEstado(u)}
                    style={styles.actionBtn}
                    title={activo ? 'Pausar acceso temporalmente' : 'Reactivar acceso'}
                  >
                    {activo ? 'Pausar' : 'Activar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnlinkTarget(u)}
                    style={styles.dangerActionBtn}
                    title="Desvincular del negocio conservando el historial de citas"
                  >
                    <UserMinus size={13} /> Desvincular
                  </button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [personal, currentUser?.id, profSing]
  );

  if (isBarber) {
    return (
      <div style={styles.restrictedBox}>
        <ShieldAlert size={36} color="#dc2626" />
        <h3 style={{ margin: '0.75rem 0 0.35rem', color: '#0f172a' }}>Acceso Exclusivo para Administración</h3>
        <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>
          Solo el administrador del negocio puede dar de alta o desvincular personal. Desde tu menú puedes gestionar tu
          agenda, horarios y bloqueos personales.
        </p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Cabecera */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Gestión de Personal</h2>
          <p style={styles.subtitle}>
            Agrega {profPlur.toLowerCase()} a tu equipo con acceso independiente a su agenda, horarios y bloqueos, o desvincúlalos de forma
            segura sin afectar las citas históricas.
          </p>
        </div>
        <div style={styles.headerActions}>
          <button type="button" onClick={fetchPersonal} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button type="button" onClick={handleOpenCreate} style={styles.primaryActionBtn}>
            <Plus size={17} />
            Agregar {profSing}
          </button>
        </div>
      </div>

      {/* Alertas */}
      {successMsg && (
        <div style={styles.successBox}>
          <CheckCircle2 size={18} color="#16a34a" style={{ flexShrink: 0 }} />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div style={styles.errorBox}>
          <AlertCircle size={18} color="#dc2626" style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tabla de Personal */}
      <DataTable<Usuario>
        title={`Equipo del ${rubro.negocioSingular}`}
        subtitle={`${activosCount} activos de ${personal.length} integrantes vinculados`}
        icon={<Users size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        data={personal}
        columns={columns}
        rowKey={(u) => u.id}
        searchPlaceholder="Buscar por nombre, correo, teléfono o rol..."
        searchMatcher={(u, q) =>
          [u.nombre_completo, u.nombre, u.correo, u.email, u.telefono, u.rol, u.rol_nombre, u.estado]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        loading={loading}
        emptyIcon={<Users size={40} color="#94a3b8" />}
        emptyMessage={`Aún no hay ${profPlur.toLowerCase()} registrados en tu equipo. Haz clic en 'Agregar ${profSing}' para dar de alta al primero.`}
      />

      {/* Modal Alta / Edición de Personal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingId !== null ? `Editar Datos del ${profSing}` : `Agregar Nuevo ${profSing}`}
        subtitle={
          editingId !== null
            ? 'Actualiza los datos de contacto o credenciales de acceso'
            : 'El especialista podrá ingresar con su correo y contraseña para gestionar su agenda, horarios y bloqueos'
        }
        icon={<UserCheck size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="520px"
      >
        <form onSubmit={handleSave} style={styles.form}>
          <div>
            <label style={styles.label}>Nombre Completo *</label>
            <input
              type="text"
              required
              placeholder="Ej. Camila Martínez"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              style={styles.input}
            />
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1.2 }}>
              <label style={styles.label}>Correo Electrónico *</label>
              <input
                type="email"
                required
                placeholder="especialista@sheargrid.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                style={styles.input}
              />
            </div>

            <div style={{ flex: 1 }}>
              <label style={styles.label}>Teléfono / WhatsApp *</label>
              <input
                type="tel"
                required
                placeholder="Ej. 300 123 4567"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Rol en el Negocio *</label>
              <select
                value={form.rol}
                onChange={(e) => setForm({ ...form, rol: e.target.value })}
                style={styles.input}
              >
                <option value="BARBER">
                  {profSing === 'Especialista'
                    ? 'Especialista (Agenda, horarios y bloqueos propios)'
                    : `Especialista / ${profSing} (Agenda, horarios y bloqueos propios)`}
                </option>
                <option value="OWNER">Administrador (Control total del negocio)</option>
              </select>
            </div>

            <div style={{ flex: 1 }}>
              <label style={styles.label}>
                Contraseña de Acceso {editingId !== null ? '(Opcional)' : '*'}
              </label>
              <div style={styles.inputWithIcon}>
                <Lock size={15} color="#94a3b8" />
                <input
                  type="password"
                  required={editingId === null}
                  minLength={8}
                  placeholder={editingId !== null ? 'Dejar vacío para mantener' : 'Mínimo 8 caracteres'}
                  autoComplete="new-password"
                  value={form.contrasena}
                  onChange={(e) => setForm({ ...form, contrasena: e.target.value })}
                  style={styles.inputInner}
                />
              </div>
            </div>
          </div>

          {/* Esquema Comercial y Reglas de Porcentaje */}
          <div style={styles.comisionSectionBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.65rem' }}>
              <Sliders size={16} color="#2563eb" />
              <strong style={{ fontSize: '0.86rem', color: '#0f172a' }}>
                Regla Comercial y Reparto de Ingresos
              </strong>
            </div>

            <div style={{ marginBottom: '0.65rem' }}>
              <label style={styles.label}>Modalidad de Cobro *</label>
              <select
                value={form.tipo_comision}
                onChange={(e) => setForm({ ...form, tipo_comision: e.target.value })}
                style={styles.input}
              >
                <option value="PORCENTAJE">Porcentaje sobre Servicios Realizados</option>
                <option value="ALQUILER_FIJO">Alquiler Fijo de Silla / Espacio</option>
              </select>
            </div>

            {form.tipo_comision === 'PORCENTAJE' ? (
              <div style={styles.formRow}>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>% para {profSing} *</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={form.porcentaje_barbero}
                    onChange={(e) => {
                      const val = Math.min(100, Math.max(0, Number(e.target.value)));
                      setForm({
                        ...form,
                        porcentaje_barbero: val,
                        porcentaje_negocio: 100 - val,
                      });
                    }}
                    style={{ ...styles.input, fontWeight: 700 }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>% para {rubro.negocioSingular} *</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={form.porcentaje_negocio}
                    onChange={(e) => {
                      const val = Math.min(100, Math.max(0, Number(e.target.value)));
                      setForm({
                        ...form,
                        porcentaje_negocio: val,
                        porcentaje_barbero: 100 - val,
                      });
                    }}
                    style={{ ...styles.input, fontWeight: 700 }}
                  />
                </div>
              </div>
            ) : (
              <div>
                <label style={styles.label}>Tarifa Fija de Alquiler de Silla (COP) *</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={form.alquiler_silla_fijo}
                  onChange={(e) =>
                    setForm({ ...form, alquiler_silla_fijo: Math.max(0, Number(e.target.value)) })
                  }
                  style={{ ...styles.input, fontWeight: 700 }}
                />
              </div>
            )}
          </div>

          <div style={styles.infoNote}>
            <CalendarCheck size={16} color="#2563eb" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Cada {profSing.toLowerCase()} tiene acceso privado para ver únicamente sus citas, definir su jornada semanal, registrar bloqueos
              puntuales y vincular su propio Google Calendar.
            </span>
          </div>

          <div style={styles.modalFooter}>
            <button type="button" onClick={handleCloseModal} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              <UserCheck size={16} />
              {submitting ? 'Guardando...' : editingId !== null ? 'Guardar Cambios' : `Registrar ${profSing}`}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Confirmación de Desvinculación Segura */}
      <Modal
        isOpen={Boolean(unlinkTarget)}
        onClose={() => !submitting && setUnlinkTarget(null)}
        title={`Desvincular ${profSing} del Negocio`}
        subtitle="Baja segura preservando el historial operativo"
        icon={<UserMinus size={20} color="#dc2626" />}
        iconBgColor="#fef2f2"
        maxWidth="470px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, fontSize: '0.92rem', color: '#334155', lineHeight: 1.55 }}>
            ¿Deseas desvincular a{' '}
            <strong style={{ color: '#0f172a' }}>
              {unlinkTarget?.nombre_completo || unlinkTarget?.nombre}
            </strong>{' '}
            de tu negocio?
          </p>

          <div style={styles.safeNoticeBox}>
            <ul style={{ margin: 0, paddingLeft: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <li>Se revocará su acceso a la plataforma de forma inmediata.</li>
              <li>Dejará de aparecer disponible en tu enlace público de reservas y se limpiarán sus turnos futuros.</li>
              <li>
                <strong>Tus citas pasadas e historial de atención no se eliminan</strong> y seguirán visibles en tu agenda.
              </li>
            </ul>
          </div>

          <div style={styles.modalFooter}>
            <button
              type="button"
              onClick={() => setUnlinkTarget(null)}
              disabled={submitting}
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmUnlink}
              disabled={submitting}
              style={styles.dangerSubmitBtn}
            >
              <UserMinus size={16} />
              {submitting ? 'Desvinculando...' : `Sí, Desvincular ${profSing}`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    maxWidth: '1200px',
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
    borderRadius: '14px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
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
    fontSize: '0.88rem',
    color: '#64748b',
    margin: '0.25rem 0 0 0',
    maxWidth: '640px',
    lineHeight: 1.45,
  },
  refreshBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    color: '#334155',
    padding: '0.55rem 0.95rem',
    borderRadius: '9px',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  primaryActionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#2563eb',
    border: 'none',
    color: '#ffffff',
    padding: '0.6rem 1.15rem',
    borderRadius: '9px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
  },
  successBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    backgroundColor: '#f0fdf4',
    border: '1px solid #bbf7d0',
    color: '#166534',
    padding: '0.8rem 1rem',
    borderRadius: '10px',
    fontSize: '0.9rem',
    fontWeight: 500,
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#b91c1c',
    padding: '0.8rem 1rem',
    borderRadius: '10px',
    fontSize: '0.9rem',
    fontWeight: 500,
  },
  avatarCircle: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.8rem',
    fontWeight: 700,
    flexShrink: 0,
  },
  selfBadge: {
    display: 'inline-block',
    marginLeft: '0.35rem',
    padding: '0.1rem 0.45rem',
    borderRadius: '6px',
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    fontSize: '0.7rem',
    fontWeight: 700,
  },
  roleBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.25rem 0.65rem',
    borderRadius: '999px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  calConnectedBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    padding: '0.22rem 0.6rem',
    borderRadius: '999px',
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    fontSize: '0.75rem',
    fontWeight: 600,
  },
  calPendingBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.22rem 0.6rem',
    borderRadius: '999px',
    backgroundColor: '#f1f5f9',
    color: '#64748b',
    fontSize: '0.75rem',
    fontWeight: 500,
  },
  statusBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.24rem 0.65rem',
    borderRadius: '999px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  esquemaPctBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    padding: '0.22rem 0.55rem',
    borderRadius: '6px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#1d4ed8',
    fontSize: '0.76rem',
    fontWeight: 600,
  },
  esquemaFijoBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.22rem 0.55rem',
    borderRadius: '6px',
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    color: '#0f172a',
    fontSize: '0.76rem',
    fontWeight: 600,
  },
  comisionSectionBox: {
    padding: '0.85rem 1rem',
    borderRadius: '10px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    display: 'flex',
    flexDirection: 'column',
  },
  actionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    color: '#334155',
    padding: '0.38rem 0.68rem',
    borderRadius: '7px',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  dangerActionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#dc2626',
    padding: '0.38rem 0.68rem',
    borderRadius: '7px',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  formRow: {
    display: 'flex',
    gap: '0.9rem',
    flexWrap: 'wrap',
  },
  label: {
    display: 'block',
    fontSize: '0.82rem',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '0.35rem',
  },
  input: {
    width: '100%',
    padding: '0.62rem 0.8rem',
    borderRadius: '9px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    boxSizing: 'border-box',
  },
  inputWithIcon: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0 0.75rem',
    borderRadius: '9px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
  },
  inputInner: {
    flex: 1,
    border: 'none',
    outline: 'none',
    padding: '0.62rem 0',
    fontSize: '0.9rem',
    color: '#0f172a',
    backgroundColor: 'transparent',
  },
  infoNote: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.6rem',
    padding: '0.75rem 0.9rem',
    borderRadius: '10px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#1e40af',
    fontSize: '0.82rem',
    lineHeight: 1.45,
  },
  safeNoticeBox: {
    padding: '0.85rem 1rem',
    borderRadius: '10px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    color: '#475569',
    fontSize: '0.84rem',
    lineHeight: 1.5,
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '0.5rem',
    paddingTop: '0.75rem',
    borderTop: '1px solid #f1f5f9',
  },
  cancelBtn: {
    padding: '0.58rem 1rem',
    borderRadius: '9px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '0.86rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  submitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.58rem 1.15rem',
    borderRadius: '9px',
    border: 'none',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontSize: '0.86rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  dangerSubmitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.58rem 1.15rem',
    borderRadius: '9px',
    border: 'none',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '0.86rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  restrictedBox: {
    backgroundColor: '#ffffff',
    borderRadius: '14px',
    border: '1px solid #e2e8f0',
    padding: '2.5rem 1.5rem',
    textAlign: 'center',
    maxWidth: '540px',
    margin: '2rem auto',
  },
};

export default PersonalPage;

import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Modal } from '../components/Modal';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { Usuario } from '../types';
import { formatRoleDisplay } from '../utils/rubro';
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
  Edit3,
  UserCheck,
  Upload,
  Search,
  Check,
  X,
  ChevronDown,
} from 'lucide-react';

export const AdminTenantsPage: React.FC = () => {
  const [tenants, setTenants] = useState<any[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [adminMode, setAdminMode] = useState<'none' | 'existing' | 'new'>('new');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [isUserComboOpen, setIsUserComboOpen] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [tenantForm, setTenantForm] = useState({
    nombre_comercial: '',
    slug_url: '',
    direccion: '',
    telefono: '',
    descripcion: '',
    logo_url: '',
    banner_url: '',
    admin_usuario_id: '',
    admin_nombre: '',
    admin_correo: '',
    admin_contrasena: '',
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [resTenants, resUsers] = await Promise.all([
        api.getAdminTenants(),
        api.getUsuarios().catch(() => ({ data: [] as Usuario[] })),
      ]);
      setTenants(resTenants.data || []);
      setUsuarios(resUsers.data || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar negocios');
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

  const handleOpenCreateModal = () => {
    setEditingTenantId(null);
    setLogoFile(null);
    setBannerFile(null);
    setAdminMode('new');
    setUserSearchQuery('');
    setIsUserComboOpen(false);
    setTenantForm({
      nombre_comercial: '',
      slug_url: '',
      direccion: '',
      telefono: '',
      descripcion: '',
      logo_url: '',
      banner_url: '',
      admin_usuario_id: '',
      admin_nombre: '',
      admin_correo: '',
      admin_contrasena: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (t: any) => {
    setEditingTenantId(t.id);
    setLogoFile(null);
    setBannerFile(null);
    setAdminMode(t.admin_id ? 'existing' : 'none');
    const initialSearchLabel =
      t.admin_nombre || t.admin_correo
        ? `${t.admin_nombre || ''} ${t.admin_correo ? `(${t.admin_correo})` : ''}`.trim()
        : '';
    setUserSearchQuery(initialSearchLabel);
    setIsUserComboOpen(false);
    setTenantForm({
      nombre_comercial: t.nombre_comercial || '',
      slug_url: t.slug_url || '',
      direccion: t.direccion || '',
      telefono: t.telefono || '',
      descripcion: t.descripcion || '',
      logo_url: t.logo_url || '',
      banner_url: t.banner_url || '',
      admin_usuario_id: t.admin_id ? String(t.admin_id) : '',
      admin_nombre: t.admin_nombre || '',
      admin_correo: t.admin_correo || '',
      admin_contrasena: '',
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingTenantId(null);
    setLogoFile(null);
    setUploadingLogo(false);
    setBannerFile(null);
    setUploadingBanner(false);
    setUserSearchQuery('');
    setIsUserComboOpen(false);
  };

  /**
   * Sube síncronamente el archivo seleccionado a Supabase Storage y asigna la URL pública
   * resultante en tenantForm.logo_url para pintarla de inmediato en el modal y guardarla en BD.
   */
  const handleSelectLogoFile = async (file: File | null) => {
    if (!file) {
      setLogoFile(null);
      return;
    }
    setErrorMsg(null);
    setLogoFile(file);
    setUploadingLogo(true);
    try {
      const uploadRes = await api.uploadAdminLogoFile(file);
      if (uploadRes.logo_url) {
        setTenantForm((prev) => ({ ...prev, logo_url: uploadRes.logo_url }));
        setLogoFile(null);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo subir el archivo de logo a Supabase Storage.');
    } finally {
      setUploadingLogo(false);
    }
  };

  /**
   * Sube síncronamente el archivo de banner seleccionado a Supabase Storage y asigna la URL pública
   * resultante en tenantForm.banner_url para pintarla de inmediato en el modal y guardarla en BD.
   */
  const handleSelectBannerFile = async (file: File | null) => {
    if (!file) {
      setBannerFile(null);
      return;
    }
    setErrorMsg(null);
    setBannerFile(file);
    setUploadingBanner(true);
    try {
      const uploadRes = await api.uploadAdminBannerFile(file);
      if (uploadRes.banner_url) {
        setTenantForm((prev) => ({ ...prev, banner_url: uploadRes.banner_url }));
        setBannerFile(null);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo subir el archivo de banner a Supabase Storage.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSaveTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      let finalLogoUrl = tenantForm.logo_url.trim() || null;
      let finalBannerUrl = tenantForm.banner_url.trim() || null;

      // Si quedó un archivo pendiente de subir, lo subimos de forma síncrona antes de guardar en BD
      if (logoFile) {
        setUploadingLogo(true);
        const uploadRes = await api.uploadAdminLogoFile(logoFile);
        finalLogoUrl = uploadRes.logo_url || finalLogoUrl;
        setUploadingLogo(false);
      }

      if (bannerFile) {
        setUploadingBanner(true);
        const uploadRes = await api.uploadAdminBannerFile(bannerFile);
        finalBannerUrl = uploadRes.banner_url || finalBannerUrl;
        setUploadingBanner(false);
      }

      const payload: any = {
        nombre_comercial: tenantForm.nombre_comercial.trim(),
        slug_url: tenantForm.slug_url.trim().toLowerCase(),
        direccion: tenantForm.direccion.trim(),
        telefono: tenantForm.telefono.trim(),
        descripcion: tenantForm.descripcion.trim(),
        logo_url: finalLogoUrl,
        banner_url: finalBannerUrl,
      };

      if (adminMode === 'existing' && tenantForm.admin_usuario_id) {
        payload.admin_usuario_id = String(tenantForm.admin_usuario_id);
        payload.usuario_id = String(tenantForm.admin_usuario_id);
      } else if (adminMode === 'new' && tenantForm.admin_correo && tenantForm.admin_nombre) {
        payload.admin_nombre = tenantForm.admin_nombre.trim();
        payload.admin_correo = tenantForm.admin_correo.trim().toLowerCase();
        if (tenantForm.admin_contrasena.trim()) {
          payload.admin_contrasena = tenantForm.admin_contrasena.trim();
        }
      }

      if (editingTenantId) {
        await api.updateTenant(editingTenantId, payload);
      } else {
        await api.createTenant(payload);
      }

      setSuccessMsg(
        editingTenantId
          ? 'Negocio actualizado correctamente.'
          : 'Nuevo negocio registrado con éxito en la plataforma.'
      );
      handleCloseModal();
      setTimeout(() => setSuccessMsg(null), 3500);
      await fetchData();
    } catch (err: any) {
      setUploadingLogo(false);
      setErrorMsg(err.message || 'Error al guardar el negocio');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = useMemo<DataTableColumn<any>[]>(
    () => [
      {
        key: 'barberia',
        header: 'Negocio',
        render: (t) => (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                backgroundColor: '#eff6ff',
                border: '1px solid #dbeafe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {t.logo_url ? (
                <img
                  src={t.logo_url}
                  alt={t.nombre_comercial}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <Building2 size={17} color="#2563eb" />
              )}
            </div>
            <div>
              <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                {t.nombre_comercial}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.15rem' }}>
                {t.id}
              </div>
            </div>
          </div>
        ),
      },
      {
        key: 'slug_url',
        header: 'Slug URL',
        render: (t) => (
          <a
            href={`/${t.slug_url}`}
            target="_blank"
            rel="noreferrer"
            style={{ ...styles.slugBadge, textDecoration: 'none' }}
          >
            /{t.slug_url}
          </a>
        ),
      },
      {
        key: 'administrador',
        header: 'Administrador (Owner)',
        render: (t) =>
          t.admin_nombre || t.admin_correo ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontWeight: 600,
                  color: '#1e293b',
                  fontSize: '0.82rem',
                }}
              >
                <UserCheck size={13} color="#2563eb" />
                {t.admin_nombre || 'Administrador'}
              </span>
              {t.admin_correo && (
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{t.admin_correo}</span>
              )}
            </div>
          ) : (
            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Sin asignar</span>
          ),
      },
      {
        key: 'ubicacion',
        header: 'Ubicación / Contacto',
        render: (t) => (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.2rem',
              fontSize: '0.8rem',
              color: '#475569',
            }}
          >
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
        ),
      },
      {
        key: 'barberos',
        header: 'Especialistas',
        render: (t) => <strong>{t.total_barberos || 0}</strong>,
      },
      {
        key: 'servicios',
        header: 'Servicios',
        render: (t) => <strong>{t.total_servicios || 0}</strong>,
      },
      {
        key: 'citas',
        header: 'Citas',
        render: (t) => <strong>{t.total_citas || 0}</strong>,
      },
      {
        key: 'estado_cuenta',
        header: 'Estado Cuenta',
        render: (t) => (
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
        ),
      },
      {
        key: 'acciones',
        header: 'Acciones',
        align: 'right',
        render: (t) => (
          <div style={{ display: 'inline-flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => handleOpenEditModal(t)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.35rem 0.65rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#1e293b',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
              title="Editar datos y administrador del negocio"
            >
              <Edit3 size={13} /> Editar
            </button>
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
        ),
      },
    ],
    [tenants, usuarios]
  );

  return (
    <div style={styles.container}>
      {/* Header con botón primario + Nuevo Negocio al lado de Refrescar */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Negocios Registrados</h2>
          <p style={styles.subtitle}>
            Módulo Administración &bull; Gestión de suscripciones, establecimientos y control de accesos
          </p>
        </div>
        <div style={styles.headerActions}>
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button onClick={handleOpenCreateModal} style={styles.primaryActionBtn}>
            <Plus size={17} />
            + Nuevo Negocio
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
      <DataTable
        title="Negocios Activos en la Plataforma"
        subtitle={`${tenants.length} establecimientos registrados`}
        icon={<Building2 size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        data={tenants}
        columns={columns}
        rowKey={(t) => t.id}
        searchPlaceholder="Buscar por nombre comercial, slug, administrador, dirección o estado..."
        searchMatcher={(t, q) =>
          [
            t.nombre_comercial,
            t.slug_url,
            t.admin_nombre,
            t.admin_correo,
            t.direccion,
            t.telefono,
            t.estado_cuenta,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        loading={loading}
        emptyIcon={<Building2 size={40} color="#94a3b8" />}
        emptyMessage="No hay negocios registrados aún en la plataforma."
      />

      {/* Modal Reutilizable para Crear y Editar Negocio + Administrador Inicial */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingTenantId ? 'Editar Negocio' : 'Registrar Nuevo Negocio'}
        subtitle={
          editingTenantId
            ? 'Actualiza la información comercial, logo y administrador asignado'
            : 'Crea un nuevo establecimiento en la plataforma y vincula su administrador'
        }
        icon={<Building2 size={20} color="#7c3aed" />}
        iconBgColor="#f5f3ff"
        maxWidth="580px"
      >
        <form onSubmit={handleSaveTenant} style={styles.form}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            <div>
              <label style={styles.label}>Nombre Comercial *</label>
              <input
                type="text"
                required
                placeholder="Ej. Lumina Studio & Spa"
                value={tenantForm.nombre_comercial}
                onChange={(e) => {
                  const val = e.target.value;
                  const slug = editingTenantId
                    ? tenantForm.slug_url
                    : val
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '');
                  setTenantForm({ ...tenantForm, nombre_comercial: val, slug_url: slug });
                }}
                style={styles.input}
              />
            </div>

            <div>
              <label style={styles.label}>Slug URL (Ruta Pública) *</label>
              <input
                type="text"
                required
                placeholder="lumina-studio"
                value={tenantForm.slug_url}
                onChange={(e) => setTenantForm({ ...tenantForm, slug_url: e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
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
              <label style={styles.label}>Teléfono de Contacto</label>
              <input
                type="tel"
                placeholder="3101234567"
                value={tenantForm.telefono}
                onChange={(e) => setTenantForm({ ...tenantForm, telefono: e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          <div>
            <label style={styles.label}>Logo del Negocio</label>
            <div
              style={{
                display: 'flex',
                gap: '0.75rem',
                alignItems: 'center',
                padding: '0.6rem 0.75rem',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#f8fafc',
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  overflow: 'hidden',
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Vista previa del logo"
              >
                {tenantForm.logo_url.trim() ? (
                  <img
                    src={tenantForm.logo_url.trim()}
                    alt="Logo preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Building2 size={20} color="#94a3b8" />
                )}
              </div>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 0.95rem',
                  borderRadius: '8px',
                  border: '1px dashed #94a3b8',
                  backgroundColor: uploadingLogo ? '#eff6ff' : '#ffffff',
                  color: '#334155',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: uploadingLogo ? 'wait' : 'pointer',
                  flexShrink: 0,
                }}
              >
                <Upload size={15} color="#2563eb" />
                {uploadingLogo
                  ? 'Subiendo imagen...'
                  : logoFile
                  ? logoFile.name
                  : 'Subir archivo de logo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingLogo}
                  onChange={(e) => handleSelectLogoFile(e.target.files?.[0] || null)}
                  style={{ display: 'none' }}
                />
              </label>
              {tenantForm.logo_url.trim() && (
                <span style={{ fontSize: '0.78rem', color: '#16a34a', fontWeight: 600 }}>
                  ✓ Imagen cargada
                </span>
              )}
            </div>
          </div>

          <div>
            <label style={styles.label}>Banner del Negocio</label>
            <div
              style={{
                display: 'flex',
                gap: '0.75rem',
                alignItems: 'center',
                padding: '0.6rem 0.75rem',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#f8fafc',
              }}
            >
              <div
                style={{
                  width: 68,
                  height: 44,
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  overflow: 'hidden',
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Vista previa del banner"
              >
                {tenantForm.banner_url.trim() ? (
                  <img
                    src={tenantForm.banner_url.trim()}
                    alt="Banner preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Building2 size={20} color="#94a3b8" />
                )}
              </div>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 0.95rem',
                  borderRadius: '8px',
                  border: '1px dashed #94a3b8',
                  backgroundColor: uploadingBanner ? '#eff6ff' : '#ffffff',
                  color: '#334155',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: uploadingBanner ? 'wait' : 'pointer',
                  flexShrink: 0,
                }}
              >
                <Upload size={15} color="#2563eb" />
                {uploadingBanner
                  ? 'Subiendo imagen...'
                  : bannerFile
                  ? bannerFile.name
                  : 'Subir archivo de banner'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingBanner}
                  onChange={(e) => handleSelectBannerFile(e.target.files?.[0] || null)}
                  style={{ display: 'none' }}
                />
              </label>
              {tenantForm.banner_url.trim() && (
                <span style={{ fontSize: '0.78rem', color: '#16a34a', fontWeight: 600 }}>
                  ✓ Imagen cargada
                </span>
              )}
            </div>
          </div>

          {/* Sección de Administrador Inicial (OWNER) */}
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '0.9rem 1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#1e293b', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <UserCheck size={16} color="#2563eb" />
                Administrador del Negocio
              </span>
              <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                <button
                  type="button"
                  onClick={() => setAdminMode('new')}
                  style={{
                    padding: '0.28rem 0.6rem',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: adminMode === 'new' ? '#2563eb' : '#cbd5e1',
                    backgroundColor: adminMode === 'new' ? '#eff6ff' : '#ffffff',
                    color: adminMode === 'new' ? '#1d4ed8' : '#475569',
                    cursor: 'pointer',
                  }}
                >
                  Crear Nuevo
                </button>
                <button
                  type="button"
                  onClick={() => setAdminMode('existing')}
                  style={{
                    padding: '0.28rem 0.6rem',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: adminMode === 'existing' ? '#2563eb' : '#cbd5e1',
                    backgroundColor: adminMode === 'existing' ? '#eff6ff' : '#ffffff',
                    color: adminMode === 'existing' ? '#1d4ed8' : '#475569',
                    cursor: 'pointer',
                  }}
                >
                  Vincular Existente
                </button>
                <button
                  type="button"
                  onClick={() => setAdminMode('none')}
                  style={{
                    padding: '0.28rem 0.6rem',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: adminMode === 'none' ? '#64748b' : '#cbd5e1',
                    backgroundColor: adminMode === 'none' ? '#f1f5f9' : '#ffffff',
                    color: '#475569',
                    cursor: 'pointer',
                  }}
                >
                  Omitir
                </button>
              </div>
            </div>

            {adminMode === 'existing' && (
              <div style={{ position: 'relative' }}>
                <label style={styles.label}>Seleccionar Usuario Registrado (Búsqueda por Nombre o Correo)</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <Search
                    size={16}
                    color="#64748b"
                    style={{ position: 'absolute', left: 12, pointerEvents: 'none' }}
                  />
                  <input
                    type="text"
                    placeholder="Escribe el nombre o correo del usuario para buscar..."
                    value={userSearchQuery}
                    onFocus={() => setIsUserComboOpen(true)}
                    onChange={(e) => {
                      setUserSearchQuery(e.target.value);
                      setIsUserComboOpen(true);
                      if (!e.target.value.trim()) {
                        setTenantForm((prev) => ({ ...prev, admin_usuario_id: '' }));
                      }
                    }}
                    style={{
                      ...styles.input,
                      paddingLeft: '2.25rem',
                      paddingRight: '2.25rem',
                      borderColor: tenantForm.admin_usuario_id ? '#2563eb' : '#cbd5e1',
                    }}
                  />
                  {userSearchQuery || tenantForm.admin_usuario_id ? (
                    <button
                      type="button"
                      title="Limpiar selección"
                      onClick={() => {
                        setUserSearchQuery('');
                        setTenantForm((prev) => ({ ...prev, admin_usuario_id: '' }));
                        setIsUserComboOpen(true);
                      }}
                      style={{
                        position: 'absolute',
                        right: 10,
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#64748b',
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: 2,
                      }}
                    >
                      <X size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      title="Mostrar lista de usuarios"
                      onClick={() => setIsUserComboOpen(!isUserComboOpen)}
                      style={{
                        position: 'absolute',
                        right: 10,
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#64748b',
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: 2,
                      }}
                    >
                      <ChevronDown size={16} />
                    </button>
                  )}
                </div>

                {tenantForm.admin_usuario_id && (
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: '0.78rem',
                      color: '#1d4ed8',
                      backgroundColor: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      borderRadius: 6,
                      padding: '4px 10px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: 600,
                    }}
                  >
                    <Check size={13} color="#2563eb" />
                    <span>
                      Usuario seleccionado:{' '}
                      {(() => {
                        const sel = usuarios.find(
                          (u) => String(u.id) === String(tenantForm.admin_usuario_id)
                        );
                        return sel
                          ? `${sel.nombre_completo || sel.nombre} (${sel.correo || sel.email})`
                          : userSearchQuery || tenantForm.admin_usuario_id;
                      })()}
                    </span>
                  </div>
                )}

                {isUserComboOpen && (
                  <div
                    style={{
                      marginTop: 6,
                      maxHeight: 195,
                      overflowY: 'auto',
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: 8,
                      boxShadow: '0 8px 20px rgba(15, 23, 42, 0.1)',
                      zIndex: 50,
                    }}
                  >
                    {(() => {
                      const q = userSearchQuery.trim().toLowerCase();
                      const filtered = usuarios.filter((u) => {
                        if (!q) return true;
                        const nombre = String(u.nombre_completo || u.nombre || '').toLowerCase();
                        const correo = String(u.correo || u.email || '').toLowerCase();
                        // Si el texto coincide exactamente con el formato seleccionado "Nombre (correo)", mostrar todos o coincidencias
                        const fullLabel = `${nombre} (${correo})`;
                        if (q === fullLabel) return true;
                        return nombre.includes(q) || correo.includes(q);
                      });

                      if (filtered.length === 0) {
                        return (
                          <div
                            style={{
                              padding: '12px 14px',
                              fontSize: '0.82rem',
                              color: '#64748b',
                              textAlign: 'center',
                            }}
                          >
                            No se encontraron usuarios que coincidan con "{userSearchQuery}".
                          </div>
                        );
                      }

                      return filtered.map((u) => {
                        const isSelected = String(tenantForm.admin_usuario_id) === String(u.id);
                        const nombreDisplay = u.nombre_completo || u.nombre || 'Usuario';
                        const correoDisplay = u.correo || u.email || '';
                        return (
                          <div
                            key={u.id}
                            onClick={() => {
                              setTenantForm((prev) => ({
                                ...prev,
                                admin_usuario_id: String(u.id),
                              }));
                              setUserSearchQuery(`${nombreDisplay} (${correoDisplay})`);
                              setIsUserComboOpen(false);
                            }}
                            style={{
                              padding: '9px 12px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                              cursor: 'pointer',
                              borderBottom: '1px solid #f1f5f9',
                              backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: '0.84rem',
                                  fontWeight: isSelected ? 700 : 600,
                                  color: '#0f172a',
                                }}
                              >
                                {nombreDisplay}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                {correoDisplay}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  backgroundColor: '#f1f5f9',
                                  color: '#475569',
                                }}
                              >
                                {formatRoleDisplay(u.rol_nombre || u.rol, 'Especialista')}
                              </span>
                              {isSelected && <Check size={15} color="#2563eb" />}
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>
            )}

            {adminMode === 'new' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={styles.label}>Nombre del Administrador</label>
                  <input
                    type="text"
                    placeholder="Ej. Carlos Mendoza"
                    value={tenantForm.admin_nombre}
                    onChange={(e) => setTenantForm({ ...tenantForm, admin_nombre: e.target.value })}
                    style={styles.input}
                  />
                </div>
                <div>
                  <label style={styles.label}>Correo del Administrador</label>
                  <input
                    type="email"
                    placeholder="admin@minegocio.com"
                    value={tenantForm.admin_correo}
                    onChange={(e) => setTenantForm({ ...tenantForm, admin_correo: e.target.value })}
                    style={styles.input}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={styles.label}>
                    Contraseña Inicial {editingTenantId ? '(dejar en blanco para mantener actual)' : ''}
                  </label>
                  <input
                    type="password"
                    placeholder={
                      editingTenantId
                        ? 'Mínimo 8 caracteres (opcional)'
                        : 'Mínimo 8 caracteres (obligatoria para un administrador nuevo)'
                    }
                    minLength={8}
                    autoComplete="new-password"
                    value={tenantForm.admin_contrasena}
                    onChange={(e) => setTenantForm({ ...tenantForm, admin_contrasena: e.target.value })}
                    style={styles.input}
                  />
                </div>
              </div>
            )}
          </div>

          <div style={styles.modalFooter}>
            <button type="button" onClick={handleCloseModal} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              <Building2 size={16} />
              {submitting
                ? 'Guardando...'
                : editingTenantId
                ? 'Guardar Cambios'
                : 'Crear Negocio en Plataforma'}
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

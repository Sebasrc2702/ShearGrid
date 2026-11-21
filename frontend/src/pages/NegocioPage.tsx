import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
  Globe,
  UploadCloud,
  Camera,
  Trash2,
  Loader2,
  Image as ImageIcon,
  PlusCircle,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RegistrarMiBarberiaModal } from '../components/RegistrarMiBarberiaModal';
import {
  useRubroConfig,
  RUBROS_CATALOGO,
  ETIQUETAS_PERSONAL_OPCIONES,
  RubroNegocioId,
} from '../utils/rubro';

const MAX_IMAGE_SIZE_MB = 5;
const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

export const NegocioPage: React.FC = () => {
  const { currentUser } = useAuth();
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const { rubro, updateRubro } = useRubroConfig(currentUser?.tenant_id, tenant);
  const [sinBarberia, setSinBarberia] = useState(false);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const [isDraggingBanner, setIsDraggingBanner] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Estados independientes para Logo (avatar cuadrado/circular) y Banner (portada horizontal)
  const [selectedLogoFile, setSelectedLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string>('');

  const [selectedBannerFile, setSelectedBannerFile] = useState<File | null>(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string>('');

  const [formData, setFormData] = useState({
    nombre_comercial: '',
    slug_url: '',
    direccion: '',
    telefono: '',
    descripcion: '',
    logo_url: '',
    banner_url: '',
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getNegocio();
      if (res.data) {
        setTenant(res.data);
        setSinBarberia(false);
        setFormData({
          nombre_comercial: res.data.nombre_comercial || '',
          slug_url: res.data.slug_url || '',
          direccion: res.data.direccion || '',
          telefono: res.data.telefono || '',
          descripcion: res.data.descripcion || '',
          logo_url: res.data.logo_url || '',
          banner_url: res.data.banner_url || '',
        });
        setLogoPreviewUrl(res.data.logo_url || '');
        setBannerPreviewUrl(res.data.banner_url || '');
        setSelectedLogoFile(null);
        setSelectedBannerFile(null);
      } else {
        setTenant(null);
        setSinBarberia(true);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al cargar los datos del negocio');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const handleTenantRegistered = () => {
      fetchData();
    };
    window.addEventListener('sheargrid:tenant-registered', handleTenantRegistered);
    window.addEventListener('barberflow:tenant-registered', handleTenantRegistered);
    return () => {
      window.removeEventListener('sheargrid:tenant-registered', handleTenantRegistered);
      window.removeEventListener('barberflow:tenant-registered', handleTenantRegistered);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (logoPreviewUrl && logoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
      if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(bannerPreviewUrl);
      }
    };
  }, [logoPreviewUrl, bannerPreviewUrl]);

  const validateImageFile = (file: File): boolean => {
    if (!file.type.startsWith('image/') && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setErrorMsg('Formato de imagen no válido. Sube archivos de imagen habituales como PNG, JPG o WEBP.');
      return false;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
      setErrorMsg(
        `La imagen seleccionada pesa ${fileSizeMB} MB y supera el límite máximo permitido de ${MAX_IMAGE_SIZE_MB} MB.`
      );
      return false;
    }

    return true;
  };

  const processLogoFile = (file: File | undefined | null) => {
    if (!file) return;
    setErrorMsg(null);
    if (!validateImageFile(file)) return;

    if (logoPreviewUrl && logoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreviewUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedLogoFile(file);
    setLogoPreviewUrl(objectUrl);
  };

  const processBannerFile = (file: File | undefined | null) => {
    if (!file) return;
    setErrorMsg(null);
    if (!validateImageFile(file)) return;

    if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(bannerPreviewUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedBannerFile(file);
    setBannerPreviewUrl(objectUrl);
  };

  const handleClearLogo = () => {
    if (logoPreviewUrl && logoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setSelectedLogoFile(null);
    setLogoPreviewUrl(formData.logo_url || '');
    if (logoInputRef.current) {
      logoInputRef.current.value = '';
    }
  };

  const handleClearBanner = () => {
    if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(bannerPreviewUrl);
    }
    setSelectedBannerFile(null);
    setBannerPreviewUrl(formData.banner_url || '');
    if (bannerInputRef.current) {
      bannerInputRef.current.value = '';
    }
  };

  const handleSaveTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);

    try {
      let updatedLogoUrl = formData.logo_url;
      let updatedBannerUrl = formData.banner_url;

      if (selectedLogoFile || selectedBannerFile) {
        setUploadingMedia(true);

        if (selectedLogoFile) {
          const logoRes = await api.uploadNegocioLogo(selectedLogoFile);
          updatedLogoUrl = logoRes.logo_url || logoRes.data?.logo_url || updatedLogoUrl;
        }

        if (selectedBannerFile) {
          const bannerRes = await api.uploadNegocioBanner(selectedBannerFile);
          updatedBannerUrl = bannerRes.banner_url || bannerRes.data?.banner_url || updatedBannerUrl;
        }

        setUploadingMedia(false);
      }

      await api.updateNegocio({
        ...formData,
        logo_url: updatedLogoUrl,
        banner_url: updatedBannerUrl,
      });

      setSuccessMsg('Datos, configuración visual, logo y banner del negocio actualizados correctamente.');
      setTimeout(() => setSuccessMsg(null), 3500);
      await fetchData();
    } catch (err: any) {
      setUploadingMedia(false);
      setErrorMsg(err.message || 'Error al guardar los datos del negocio');
    } finally {
      setSaving(false);
    }
  };

  const isOwnerWithoutTenant =
    ['OWNER', 'ADMIN'].includes((currentUser?.rol_nombre || currentUser?.rol || '').toUpperCase()) &&
    !currentUser?.tenant_id &&
    !tenant &&
    (sinBarberia || !loading);

  if (isOwnerWithoutTenant) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <div>
            <h2 style={styles.title}>Registrar mi negocio</h2>
            <p style={styles.subtitle}>
              Módulo Configuración &bull; Registra los datos iniciales de tu establecimiento para activar tu cuenta
            </p>
          </div>
          <button
            onClick={() => setIsRegisterModalOpen(true)}
            type="button"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.65rem 1.2rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
            }}
          >
            <PlusCircle size={17} />
            Registrar mi negocio
          </button>
        </div>

        <div
          style={{
            ...styles.card,
            padding: '2.5rem 2rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '16px',
              backgroundColor: '#eff6ff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Building2 size={32} color="#2563eb" />
          </div>
          <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 700, color: '#0f172a' }}>
            Aún no has registrado tu negocio
          </h3>
          <p style={{ margin: 0, maxWidth: '520px', color: '#475569', fontSize: '0.92rem', lineHeight: 1.6 }}>
            Como Administrador (Owner), puedes crear y configurar tu negocio (salón de belleza, spa, centro de estética o barbería) indicando su nombre comercial, enlace público (slug), dirección, teléfono, logo y banner. Una vez creado, quedará vinculado permanentemente a tu cuenta.
          </p>
          <button
            type="button"
            onClick={() => setIsRegisterModalOpen(true)}
            style={{
              marginTop: '0.5rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.55rem',
              padding: '0.8rem 1.6rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.95rem',
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
            }}
          >
            <PlusCircle size={18} />
            Registrar mi negocio
          </button>
        </div>

        <RegistrarMiBarberiaModal
          isOpen={isRegisterModalOpen}
          onClose={() => setIsRegisterModalOpen(false)}
          onSuccess={async (createdTenant) => {
            setTenant(createdTenant);
            setSinBarberia(false);
            setSuccessMsg('¡Tu negocio fue registrado con éxito! Ahora puedes gestionar tu Perfil del negocio.');
            setTimeout(() => setSuccessMsg(null), 4500);
            await fetchData();
          }}
        />
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Perfil del negocio</h2>
          <p style={styles.subtitle}>
            Módulo Configuración &bull; Identidad visual (Logo y Banner), rubro del establecimiento, dirección y contacto
          </p>
        </div>
        <button onClick={fetchData} style={styles.refreshBtn} type="button">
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
              {currentUser?.tenant_id
                ? `ID de Sucursal: ${currentUser.tenant_id}`
                : 'Configuración general del establecimiento'}
            </p>
          </div>
          {tenant?.estado_cuenta && (
            <span
              style={{
                ...styles.accountBadge,
                backgroundColor: tenant.estado_cuenta === 'ACTIVO' ? '#dcfce7' : '#fee2e2',
                color: tenant.estado_cuenta === 'ACTIVO' ? '#15803d' : '#991b1b',
              }}
            >
              <ShieldCheck size={14} />
              Cuenta {tenant.estado_cuenta}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveTenant} style={styles.form}>
          {/* ============================================================== */}
          {/* 1. UPLOADER DE LOGO DEL NEGOCIO (logo_url - Cuadrado/Avatar)   */}
          {/* ============================================================== */}
          <div>
            <label style={styles.label}>
              1. Logo del Negocio (PNG, JPG o WEBP habitual &bull; sin dimensiones rígidas, máx. 5 MB)
            </label>

            <input
              ref={logoInputRef}
              type="file"
              accept="image/png, image/jpeg, image/jpg, image/webp"
              onChange={(e) => processLogoFile(e.target.files?.[0])}
              style={{ display: 'none' }}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingLogo(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDraggingLogo(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingLogo(false);
                processLogoFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => logoInputRef.current?.click()}
              style={{
                ...styles.dropzoneContainer,
                ...(isDraggingLogo ? styles.dropzoneDragging : {}),
              }}
            >
              <div style={styles.logoPreviewWrapper}>
                {logoPreviewUrl ? (
                  <img
                    src={logoPreviewUrl}
                    alt="Vista previa del logo"
                    style={styles.previewImage}
                  />
                ) : (
                  <div style={styles.previewPlaceholder}>
                    <ImageIcon size={28} color="#64748b" />
                  </div>
                )}
              </div>

              <div style={styles.dropzoneContent}>
                <div style={styles.dropzoneTitle}>
                  {selectedLogoFile
                    ? `Logo seleccionado: ${selectedLogoFile.name}`
                    : 'Subir Logo o Avatar de la Marca'}
                </div>
                <p style={styles.dropzoneHint}>
                  Imagen cuadrada o circular que representa el isotipo de tu negocio.
                </p>

                <div style={styles.uploadButtonsRow} onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    style={styles.selectFileBtn}
                  >
                    <Camera size={15} />
                    <span>Subir archivo de logo</span>
                  </button>

                  {selectedLogoFile && (
                    <button
                      type="button"
                      onClick={handleClearLogo}
                      style={styles.cancelFileBtn}
                    >
                      <Trash2 size={14} />
                      <span>Descartar</span>
                    </button>
                  )}
                </div>
              </div>

              <div style={styles.uploadCloudBadge}>
                <UploadCloud size={20} color="#2563eb" />
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* 2. UPLOADER DE BANNER DE FONDO (banner_url - Panorámico)       */}
          {/* ============================================================== */}
          <div>
            <label style={styles.label}>
              2. Banner / Portada de Fondo (PNG, JPG o WEBP &bull; se adapta automáticamente sin dimensiones rígidas, máx. 5 MB)
            </label>

            <input
              ref={bannerInputRef}
              type="file"
              accept="image/png, image/jpeg, image/jpg, image/webp"
              onChange={(e) => processBannerFile(e.target.files?.[0])}
              style={{ display: 'none' }}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingBanner(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDraggingBanner(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingBanner(false);
                processBannerFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => bannerInputRef.current?.click()}
              style={{
                ...styles.bannerDropzoneContainer,
                ...(isDraggingBanner ? styles.dropzoneDragging : {}),
              }}
            >
              {/* Previsualización panorámica widescreen */}
              <div style={styles.bannerPreviewWrapper}>
                {bannerPreviewUrl ? (
                  <img
                    src={bannerPreviewUrl}
                    alt="Vista previa del banner panorámico"
                    style={styles.previewImage}
                  />
                ) : (
                  <div style={styles.bannerPlaceholder}>
                    <ImageIcon size={32} color="#64748b" />
                    <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>
                      Vista previa panorámica (16:9) sin imagen cargada
                    </span>
                  </div>
                )}
              </div>

              <div style={styles.bannerDropzoneFooter}>
                <div>
                  <div style={styles.dropzoneTitle}>
                    {selectedBannerFile
                      ? `Banner seleccionado: ${selectedBannerFile.name}`
                      : 'Toca o arrastra aquí la foto horizontal de portada'}
                  </div>
                  <p style={styles.dropzoneHint}>
                    Esta imagen se mostrará a ancho completo en el encabezado superior de tu página pública (/[slug]).
                  </p>
                </div>

                <div style={styles.uploadButtonsRow} onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    style={styles.selectFileBtn}
                  >
                    <Camera size={15} />
                    <span>Subir archivo de banner</span>
                  </button>

                  {selectedBannerFile && (
                    <button
                      type="button"
                      onClick={handleClearBanner}
                      style={styles.cancelFileBtn}
                    >
                      <Trash2 size={14} />
                      <span>Descartar</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* 3. PARAMETRIZACIÓN VISUAL POR TIPO DE NEGOCIO (FRONTEND)       */}
          {/* ============================================================== */}
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '1.15rem 1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={17} color="#2563eb" />
              <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a' }}>
                Personalización Visual por Tipo de Negocio (Interfaz)
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#475569', lineHeight: 1.5 }}>
              Adapta las etiquetas de la interfaz y cómo se denomina a tu equipo de trabajo según el rubro de tu establecimiento (salón de belleza, spa, centro de estética o barbería).
            </p>

            <div style={styles.formRow}>
              <div style={{ flex: 1.2 }}>
                <label style={styles.label}>Rubro / Tipo de Negocio</label>
                <select
                  value={rubro.id}
                  onChange={(e) => {
                    const nextId = e.target.value as RubroNegocioId;
                    const preset = RUBROS_CATALOGO[nextId] || RUBROS_CATALOGO.GENERAL;
                    updateRubro({
                      rubroId: nextId,
                      profesionalSingular: preset.profesionalSingular,
                      profesionalPlural: preset.profesionalPlural,
                    });
                  }}
                  style={styles.input}
                >
                  {Object.values(RUBROS_CATALOGO).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nombreRubro}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ flex: 1 }}>
                <label style={styles.label}>Etiqueta del Personal en el Sistema</label>
                <select
                  value={rubro.profesionalSingular}
                  onChange={(e) => {
                    const selectedSing = e.target.value;
                    const match = ETIQUETAS_PERSONAL_OPCIONES.find((o) => o.singular === selectedSing);
                    updateRubro({
                      rubroId: rubro.id,
                      profesionalSingular: selectedSing,
                      profesionalPlural: match?.plural || `${selectedSing}s`,
                    });
                  }}
                  style={styles.input}
                >
                  {ETIQUETAS_PERSONAL_OPCIONES.map((opt) => (
                    <option key={opt.singular} value={opt.singular}>
                      {opt.singular} ({opt.plural})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* 4. DATOS COMERCIALES DEL ESTABLECIMIENTO                       */}
          {/* ============================================================== */}
          <div>
            <label style={styles.label}>Nombre Comercial del Negocio *</label>
            <input
              type="text"
              required
              value={formData.nombre_comercial}
              onChange={(e) => setFormData({ ...formData, nombre_comercial: e.target.value })}
              placeholder="Ej. Lumina Studio & Spa"
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Slug URL (Subdominio / Enlace web) *</label>
            <div style={styles.slugWrapper}>
              <span style={styles.slugPrefix}>
                <Globe size={14} /> sheargrid.app/
              </span>
              <input
                type="text"
                required
                value={formData.slug_url}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    slug_url: e.target.value.toLowerCase().replace(/\s+/g, '-'),
                  })
                }
                placeholder="mi-negocio"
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
            <label style={styles.label}>Descripción del Negocio / Quiénes Somos</label>
            <textarea
              rows={4}
              value={formData.descripcion}
              onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
              placeholder={rubro.placeholderDescripcionNegocio}
              style={styles.textarea}
            />
          </div>

          <div style={styles.formActions}>
            <button type="submit" disabled={saving || uploadingMedia} style={styles.saveBtn}>
              {saving || uploadingMedia ? (
                <>
                  <Loader2 size={16} className="spinning" />
                  <span>{uploadingMedia ? 'Subiendo imágenes...' : 'Guardando...'}</span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span>Guardar Cambios del Negocio</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Acceso a Franquicia (Multi-Sede) */}
      {tenant && (tenant.es_franquicia || Number(tenant.max_sedes) > 1) && (
        <div
          style={{
            backgroundColor: '#f8fafc',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '1.25rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ width: 42, height: 42, borderRadius: '10px', backgroundColor: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Building2 size={22} color="#2563eb" />
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#0f172a' }}>
                Negocio Multi-Sede / Franquicia
              </h4>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.83rem', color: '#64748b' }}>
                La gestión de tus sucursales y la distribución de personal se administran en la sección dedicada.
              </p>
            </div>
          </div>
          <Link
            to="/negocio/franquicia"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#0f172a',
              color: '#ffffff',
              padding: '0.6rem 1.15rem',
              borderRadius: '8px',
              fontSize: '0.85rem',
              fontWeight: 600,
              textDecoration: 'none',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.15)',
            }}
          >
            <span>Administrar Franquicia</span>
            <span style={{ fontSize: '1rem' }}>→</span>
          </Link>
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
    gap: '1.35rem',
  },
  formRow: {
    display: 'flex',
    gap: '1.25rem',
    flexWrap: 'wrap',
  },
  label: {
    display: 'block',
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '0.45rem',
  },
  dropzoneContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '1.25rem',
    padding: '1.15rem',
    borderRadius: '12px',
    border: '2px dashed #cbd5e1',
    backgroundColor: '#f8fafc',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    flexWrap: 'wrap',
  },
  bannerDropzoneContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.9rem',
    padding: '1rem',
    borderRadius: '12px',
    border: '2px dashed #cbd5e1',
    backgroundColor: '#f8fafc',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  dropzoneDragging: {
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff',
  },
  logoPreviewWrapper: {
    width: '86px',
    height: '86px',
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    border: '2px solid #cbd5e1',
    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  bannerPreviewWrapper: {
    width: '100%',
    height: '165px',
    borderRadius: '10px',
    backgroundColor: '#e2e8f0',
    border: '1px solid #cbd5e1',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerPlaceholder: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.4rem',
    width: '100%',
    height: '100%',
    backgroundColor: '#f1f5f9',
  },
  bannerDropzoneFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    flexWrap: 'wrap',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  previewPlaceholder: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    backgroundColor: '#f1f5f9',
  },
  dropzoneContent: {
    flex: 1,
    minWidth: '220px',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem',
  },
  dropzoneTitle: {
    fontSize: '0.92rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  dropzoneHint: {
    fontSize: '0.8rem',
    color: '#64748b',
    margin: 0,
    lineHeight: 1.45,
  },
  uploadButtonsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    marginTop: '0.35rem',
    flexWrap: 'wrap',
  },
  selectFileBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.5rem 0.95rem',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  cancelFileBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    padding: '0.5rem 0.85rem',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  uploadCloudBadge: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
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
  textarea: {
    width: '100%',
    padding: '0.75rem 0.9rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    color: '#0f172a',
    fontFamily: 'inherit',
    lineHeight: 1.55,
    resize: 'vertical',
    boxSizing: 'border-box',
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

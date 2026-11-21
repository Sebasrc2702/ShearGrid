import React, { useState } from 'react';
import { Modal } from './Modal';
import { api } from '../services/api';
import { Tenant } from '../types';
import { useAuth } from '../context/AuthContext';
import { Building2, Upload, CheckCircle2, AlertCircle } from 'lucide-react';

interface RegistrarMiBarberiaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (createdTenant: Tenant) => void;
}

export const RegistrarMiBarberiaModal: React.FC<RegistrarMiBarberiaModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { updateCurrentUserState, refreshUser } = useAuth();

  const [form, setForm] = useState({
    nombre_comercial: '',
    slug_url: '',
    direccion: '',
    telefono: '',
    descripcion: '',
    logo_url: '',
    banner_url: '',
  });

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSelectLogoFile = async (file: File | null) => {
    setLogoFile(file);
    if (!file) return;

    setUploadingLogo(true);
    setErrorMsg(null);
    try {
      const res = await api.uploadNegocioOnboardingLogo(file);
      if (res.logo_url) {
        setForm((prev) => ({ ...prev, logo_url: res.logo_url }));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al subir el logo a Supabase Storage');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSelectBannerFile = async (file: File | null) => {
    setBannerFile(file);
    if (!file) return;

    setUploadingBanner(true);
    setErrorMsg(null);
    try {
      const res = await api.uploadNegocioOnboardingBanner(file);
      if (res.banner_url) {
        setForm((prev) => ({ ...prev, banner_url: res.banner_url }));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al subir el banner a Supabase Storage');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (uploadingLogo || uploadingBanner) {
      setErrorMsg('Por favor espera a que termine de subir la imagen a Supabase Storage.');
      return;
    }

    setSubmitting(true);
    try {
      let finalLogoUrl = form.logo_url.trim() || null;
      if (logoFile && !finalLogoUrl) {
        const up = await api.uploadNegocioOnboardingLogo(logoFile);
        finalLogoUrl = up.logo_url || null;
      }

      let finalBannerUrl = form.banner_url.trim() || null;
      if (bannerFile && !finalBannerUrl) {
        const up = await api.uploadNegocioOnboardingBanner(bannerFile);
        finalBannerUrl = up.banner_url || null;
      }

      const res = await api.registrarMiBarberia({
        nombre_comercial: form.nombre_comercial.trim(),
        slug_url: form.slug_url.trim(),
        direccion: form.direccion.trim(),
        telefono: form.telefono.trim(),
        descripcion: form.descripcion.trim(),
        logo_url: finalLogoUrl,
        banner_url: finalBannerUrl,
      });

      // Actualizar inmediatamente el usuario en sesión con el nuevo tenant_id para que
      // la opción "Registrar mi Barbería" desaparezca permanentemente de todo el panel
      updateCurrentUserState({
        tenant_id: res.data.id,
        ...(res.usuario || {}),
        ...(res.token ? { token: res.token } : {}),
      });
      await refreshUser();

      window.dispatchEvent(
        new CustomEvent('sheargrid:tenant-registered', { detail: res.data })
      );
      window.dispatchEvent(
        new CustomEvent('barberflow:tenant-registered', { detail: res.data })
      );

      if (onSuccess) {
        onSuccess(res.data);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar tu negocio');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Registrar mi Negocio"
      subtitle="Configura tu establecimiento y actívalo de inmediato en la plataforma ShearGrid"
      icon={<Building2 size={20} color="#2563eb" />}
      iconBgColor="#eff6ff"
      maxWidth="580px"
    >
      <form onSubmit={handleSubmit} style={styles.form}>
        {errorMsg && (
          <div style={styles.errorBox}>
            <AlertCircle size={17} color="#dc2626" style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
          <div>
            <label style={styles.label}>Nombre Comercial *</label>
            <input
              type="text"
              required
              placeholder="Ej. Lumina Studio & Spa"
              value={form.nombre_comercial}
              onChange={(e) => {
                const val = e.target.value;
                const slug = val
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-')
                  .replace(/^-|-$/g, '');
                setForm({ ...form, nombre_comercial: val, slug_url: slug });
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
              value={form.slug_url}
              onChange={(e) =>
                setForm({
                  ...form,
                  slug_url: e.target.value.toLowerCase().replace(/\s+/g, '-'),
                })
              }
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
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Teléfono de Contacto</label>
            <input
              type="tel"
              placeholder="3101234567"
              value={form.telefono}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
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
              {form.logo_url.trim() ? (
                <img
                  src={form.logo_url.trim()}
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
                accept="image/png,image/jpeg,image/jpg,image/webp"
                disabled={uploadingLogo}
                onChange={(e) => handleSelectLogoFile(e.target.files?.[0] || null)}
                style={{ display: 'none' }}
              />
            </label>
            {form.logo_url.trim() && (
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
              {form.banner_url.trim() ? (
                <img
                  src={form.banner_url.trim()}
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
                accept="image/png,image/jpeg,image/jpg,image/webp"
                disabled={uploadingBanner}
                onChange={(e) => handleSelectBannerFile(e.target.files?.[0] || null)}
                style={{ display: 'none' }}
              />
            </label>
            {form.banner_url.trim() && (
              <span style={{ fontSize: '0.78rem', color: '#16a34a', fontWeight: 600 }}>
                ✓ Imagen cargada
              </span>
            )}
          </div>
        </div>

        <div>
          <label style={styles.label}>Descripción del Establecimiento (Opcional)</label>
          <textarea
            rows={2}
            placeholder="Especialistas en belleza, cuidado personal, bienestar y estilo..."
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            style={{ ...styles.input, resize: 'vertical' }}
          />
        </div>

        <div style={styles.modalFooter}>
          <button type="button" onClick={onClose} style={styles.cancelBtn}>
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || uploadingLogo || uploadingBanner}
            style={styles.submitBtn}
          >
            <CheckCircle2 size={16} />
            {submitting
              ? 'Registrando Negocio...'
              : uploadingLogo || uploadingBanner
              ? 'Subiendo imagen...'
              : 'Crear y Vincular mi Negocio'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

const styles: Record<string, React.CSSProperties> = {
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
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
    padding: '0.6rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.88rem',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    outline: 'none',
    boxSizing: 'border-box',
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#b91c1c',
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 500,
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '0.5rem',
    paddingTop: '0.85rem',
    borderTop: '1px solid #e2e8f0',
  },
  cancelBtn: {
    padding: '0.6rem 1.1rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  submitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.6rem 1.25rem',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
  },
};

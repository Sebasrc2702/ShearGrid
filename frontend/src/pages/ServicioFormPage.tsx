import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { CategoriaServicio } from '../types';
import { SearchableSelect, SearchOption } from '../components/SearchableSelect';
import { ServiceImageUploader } from '../components/ServiceImageUploader';
import { Scissors, ArrowLeft, Save, AlertCircle, CheckCircle2, Tag } from 'lucide-react';

export const ServicioFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [loading, setLoading] = useState(false);
  const [categorias, setCategorias] = useState<CategoriaServicio[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    nombre: '',
    categoria: '',
    duracion_minutos: 30,
    precio_referencial: 20000,
    descripcion: '',
    icono_estilo: 'CORTE',
    imagen_url: '',
    popular: false,
  });

  useEffect(() => {
    api
      .getCategoriasServicio(true)
      .then((res) => {
        const lista = res.data || [];
        setCategorias(lista);
        if (!id && lista.length > 0) {
          setFormData((prev) => ({
            ...prev,
            categoria: prev.categoria || lista[0].nombre,
          }));
        }
      })
      .catch(() => {});

    if (id) {
      setLoading(true);
      api
        .getServicios()
        .then((res) => {
          const s = res.data.find((item) => item.id === id);
          if (s) {
            setFormData({
              nombre: s.nombre,
              categoria: s.categoria || '',
              duracion_minutos: s.duracion_minutos,
              precio_referencial: Number(s.precio_referencial),
              descripcion: s.descripcion || '',
              icono_estilo: s.icono_estilo || 'CORTE',
              imagen_url: s.imagen_url || '',
              popular: Boolean(s.popular),
            });
          } else {
            setErrorMsg('Servicio no encontrado');
          }
        })
        .catch((err) => setErrorMsg(err.message))
        .finally(() => setLoading(false));
    }
  }, [id]);

  // Liberar memoria del blob local cuando cambie la previsualización
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      let finalImagenUrl = formData.imagen_url;

      // Si el usuario seleccionó o arrastró un archivo de imagen, subirlo primero al backend
      if (selectedFile) {
        const uploadRes = await api.uploadServicioImagen(selectedFile);
        finalImagenUrl = uploadRes.imagen_url;
      }

      const payload = {
        ...formData,
        imagen_url: finalImagenUrl,
      };

      if (isEditing && id) {
        await api.updateServicio(id, payload);
        setSuccessMsg('Servicio actualizado con éxito en el catálogo.');
      } else {
        await api.createServicio(payload);
        setSuccessMsg('Nuevo servicio registrado exitosamente.');
      }
      setTimeout(() => {
        navigate('/servicios');
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar el servicio');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      {/* Barra de cabecera */}
      <div style={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Link to="/servicios" style={styles.backBtn} title="Volver a la lista de servicios">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h2 style={styles.title}>
              {isEditing ? 'Editar Servicio' : 'Registrar Nuevo Servicio'}
            </h2>
            <p style={styles.subtitle}>
              Módulo Catálogo &bull; Parametrización de precio, duración, categoría e imagen del servicio
            </p>
          </div>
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

      {/* Formulario Dedicado */}
      <div style={styles.card}>
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.sectionTitleRow}>
            <Scissors size={20} color="#2563eb" />
            <h3 style={styles.sectionTitle}>Datos del Servicio</h3>
          </div>

          <div>
            <label style={styles.label}>Nombre del Servicio *</label>
            <input
              type="text"
              required
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              placeholder="Ej. Limpieza Facial Profunda, Corte & Styling, Masaje Relajante"
              style={styles.input}
            />
          </div>

          <div style={styles.formRow}>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.35rem',
                }}
              >
                <label style={{ ...styles.label, marginBottom: 0 }}>Categoría *</label>
                <Link
                  to="/servicios/categorias"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: '#2563eb',
                    textDecoration: 'none',
                  }}
                >
                  <Tag size={12} /> Gestionar categorías
                </Link>
              </div>
              <SearchableSelect
                required
                placeholder="Busca o selecciona una categoría..."
                value={formData.categoria}
                options={(() => {
                  const baseOpts: SearchOption[] = categorias.map((c) => ({
                    id: c.nombre,
                    value: c.nombre,
                    label: c.nombre,
                    badge: 'Activa',
                    badgeColor: 'green',
                  }));
                  if (
                    formData.categoria &&
                    !baseOpts.some(
                      (o) =>
                        String(o.value ?? o.id ?? '').toLowerCase() ===
                        formData.categoria.toLowerCase()
                    )
                  ) {
                    baseOpts.unshift({
                      id: formData.categoria,
                      value: formData.categoria,
                      label: formData.categoria,
                    });
                  }
                  return baseOpts;
                })()}
                onChange={(val) => setFormData({ ...formData, categoria: String(val || '') })}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Duración Estimada (Minutos) *</label>
              <input
                type="number"
                required
                min={5}
                step={5}
                value={formData.duracion_minutos}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    duracion_minutos: parseInt(e.target.value, 10) || 0,
                  })
                }
                style={styles.input}
              />
            </div>
          </div>

          <div>
            <label style={styles.label}>Precio Referencial (COP) *</label>
            <input
              type="number"
              required
              min={0}
              step={1000}
              value={formData.precio_referencial}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  precio_referencial: parseFloat(e.target.value) || 0,
                })
              }
              style={styles.input}
            />
          </div>

          {/* Uploader Responsivo con Previsualización en Tiempo Real (Reemplaza el input URL) */}
          <ServiceImageUploader
            currentImageUrl={formData.imagen_url}
            previewUrl={previewUrl}
            onFileSelect={(file, localPreview) => {
              setSelectedFile(file);
              setPreviewUrl(localPreview);
            }}
            onClearExisting={() => {
              setFormData((prev) => ({ ...prev, imagen_url: '' }));
            }}
          />

          <div>
            <label style={styles.label}>Descripción Detallada</label>
            <textarea
              rows={4}
              value={formData.descripcion}
              onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
              placeholder="Explica qué incluye el servicio (productos utilizados, preparación, técnicas aplicadas, recomendaciones, etc.)..."
              style={{ ...styles.input, resize: 'vertical' }}
            />
          </div>

          <div style={styles.checkboxRow}>
            <input
              type="checkbox"
              id="popularCheck"
              checked={formData.popular}
              onChange={(e) => setFormData({ ...formData, popular: e.target.checked })}
              style={{ width: '18px', height: '18px' }}
            />
            <label
              htmlFor="popularCheck"
              style={{ fontSize: '0.9rem', color: '#1e293b', cursor: 'pointer' }}
            >
              Destacar como servicio popular en el catálogo web
            </label>
          </div>

          <div style={styles.formActions}>
            <button
              type="button"
              onClick={() => navigate('/servicios')}
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button type="submit" disabled={loading} style={styles.saveBtn}>
              <Save size={16} />
              {loading
                ? 'Guardando...'
                : isEditing
                ? 'Guardar Cambios'
                : 'Registrar Servicio'}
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
    maxWidth: '800px',
    margin: '0 auto',
    width: '100%',
  },
  header: {
    backgroundColor: '#ffffff',
    padding: '1.25rem 1.5rem',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  backBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '36px',
    height: '36px',
    borderRadius: '8px',
    backgroundColor: '#f1f5f9',
    color: '#334155',
    textDecoration: 'none',
  },
  title: {
    fontSize: '1.35rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  subtitle: {
    fontSize: '0.85rem',
    color: '#64748b',
    margin: '0.2rem 0 0 0',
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
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
  },
  sectionTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    paddingBottom: '0.75rem',
    borderBottom: '1px solid #e2e8f0',
    marginBottom: '0.5rem',
  },
  sectionTitle: {
    margin: 0,
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#0f172a',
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
  checkboxRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginTop: '0.25rem',
  },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '1rem',
    marginTop: '1.5rem',
    paddingTop: '1rem',
    borderTop: '1px solid #e2e8f0',
  },
  cancelBtn: {
    padding: '0.65rem 1.25rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#475569',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  saveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.65rem 1.5rem',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

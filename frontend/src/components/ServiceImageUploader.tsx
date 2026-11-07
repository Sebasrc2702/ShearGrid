import React, { useRef, useState } from 'react';
import { UploadCloud, Image as ImageIcon, Camera, Trash2 } from 'lucide-react';

export interface ServiceImageUploaderProps {
  currentImageUrl?: string;
  previewUrl?: string | null;
  onFileSelect: (file: File | null, localPreviewUrl: string | null) => void;
  onClearExisting?: () => void;
}

export const ServiceImageUploader: React.FC<ServiceImageUploaderProps> = ({
  currentImageUrl,
  previewUrl,
  onFileSelect,
  onClearExisting,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const activePreview = previewUrl || currentImageUrl || null;

  const processSelectedFile = (file: File | undefined) => {
    setLocalError(null);
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLocalError('Selecciona un archivo de imagen válido (PNG, JPG o WEBP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setLocalError('La imagen supera el tamaño máximo permitido de 5 MB.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    onFileSelect(file, objectUrl);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    processSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    processSelectedFile(file);
  };

  const handleRemoveImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onFileSelect(null, null);
    if (onClearExisting) {
      onClearExisting();
    }
  };

  return (
    <div style={styles.wrapper}>
      <label style={styles.label}>Imagen / Miniatura del Servicio (Opcional)</label>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />

      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{
          ...styles.dropzone,
          borderColor: isDragging ? '#2563eb' : '#cbd5e1',
          backgroundColor: isDragging ? '#eff6ff' : '#f8fafc',
        }}
      >
        {activePreview ? (
          <div style={styles.previewContainer}>
            <img
              src={activePreview}
              alt="Vista previa del servicio"
              style={styles.previewImg}
            />
            <div style={styles.previewInfo}>
              <span style={styles.previewBadge}>
                <ImageIcon size={13} /> Vista previa lista
              </span>
              <p style={styles.previewHint}>
                Haz clic o arrastra otra foto para reemplazar la imagen del servicio.
              </p>
              <div style={styles.previewActions}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  style={styles.changeBtn}
                >
                  <Camera size={14} /> Cambiar Foto
                </button>
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  style={styles.removeBtn}
                >
                  <Trash2 size={14} /> Quitar
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div style={styles.emptyState}>
            <div style={styles.uploadIconCircle}>
              <UploadCloud size={24} color="#2563eb" />
            </div>
            <div style={styles.emptyTitle}>
              Toca para subir foto desde tu galería/cámara o arrastra una imagen aquí
            </div>
            <div style={styles.emptySubtitle}>
              Formatos soportados: PNG, JPG, WEBP (Máx. 5 MB)
            </div>
          </div>
        )}
      </div>

      {localError && <p style={styles.errorText}>{localError}</p>}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem',
  },
  label: {
    display: 'block',
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#334155',
  },
  dropzone: {
    border: '2px dashed #cbd5e1',
    borderRadius: '12px',
    padding: '1.15rem',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    gap: '0.45rem',
    padding: '0.5rem 0',
  },
  uploadIconCircle: {
    width: '48px',
    height: '48px',
    borderRadius: '9999px',
    backgroundColor: '#dbeafe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '0.2rem',
  },
  emptyTitle: {
    fontSize: '0.9rem',
    fontWeight: 600,
    color: '#0f172a',
  },
  emptySubtitle: {
    fontSize: '0.78rem',
    color: '#64748b',
  },
  previewContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '1.15rem',
    flexWrap: 'wrap',
  },
  previewImg: {
    width: '92px',
    height: '92px',
    borderRadius: '10px',
    objectFit: 'cover',
    border: '2px solid #e2e8f0',
    backgroundColor: '#ffffff',
    flexShrink: 0,
  },
  previewInfo: {
    flex: 1,
    minWidth: '200px',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.45rem',
  },
  previewBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    fontSize: '0.76rem',
    fontWeight: 700,
    color: '#15803d',
    backgroundColor: '#dcfce7',
    padding: '0.2rem 0.6rem',
    borderRadius: '9999px',
    width: 'fit-content',
  },
  previewHint: {
    margin: 0,
    fontSize: '0.82rem',
    color: '#475569',
  },
  previewActions: {
    display: 'flex',
    gap: '0.5rem',
    marginTop: '0.2rem',
  },
  changeBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.4rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#1e293b',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  removeBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.4rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid #fecaca',
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  errorText: {
    margin: '0.25rem 0 0 0',
    fontSize: '0.8rem',
    color: '#dc2626',
    fontWeight: 500,
  },
};


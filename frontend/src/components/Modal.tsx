import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconBgColor?: string;
  maxWidth?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  iconBgColor = '#eff6ff',
  maxWidth = '520px',
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      style={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div style={{ ...styles.modalCard, maxWidth }}>
        {/* Header del Modal */}
        <div style={styles.modalHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            {icon && (
              <div style={{ ...styles.iconCircle, backgroundColor: iconBgColor }}>
                {icon}
              </div>
            )}
            <div>
              <h3 style={styles.modalTitle}>{title}</h3>
              {subtitle && <p style={styles.modalSubtitle}>{subtitle}</p>}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={styles.closeBtn}
            title="Cerrar ventana"
          >
            <X size={18} color="#64748b" />
          </button>
        </div>

        {/* Contenido / Formulario del Modal */}
        <div style={styles.modalBody}>{children}</div>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  backdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    backdropFilter: 'blur(4px)',
    WebkitBackdropFilter: 'blur(4px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1rem',
    overflowY: 'auto',
  },
  modalCard: {
    width: '100%',
    maxHeight: 'calc(100vh - 2rem)',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#ffffff',
    borderRadius: '14px',
    boxShadow: '0 20px 25px -5px rgba(15, 23, 42, 0.25), 0 8px 10px -6px rgba(15, 23, 42, 0.1)',
    border: '1px solid #e2e8f0',
    overflow: 'hidden',
    animation: 'fadeIn 0.15s ease-out',
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    padding: '1.15rem 1.5rem',
    borderBottom: '1px solid #f1f5f9',
    flexShrink: 0,
    backgroundColor: '#ffffff',
  },
  iconCircle: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  modalTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  modalSubtitle: {
    margin: '0.2rem 0 0 0',
    fontSize: '0.82rem',
    color: '#64748b',
  },
  closeBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '34px',
    height: '34px',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    cursor: 'pointer',
    flexShrink: 0,
  },
  modalBody: {
    padding: '1.25rem 1.5rem',
    overflowY: 'auto',
    flex: 1,
    minHeight: 0,
  },
};


import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { CategoriaServicio } from '../types';
import { Modal } from '../components/Modal';
import { DataTable, DataTableColumn } from '../components/DataTable';
import {
  Tag,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Power,
} from 'lucide-react';

export const CategoriasServicioPage: React.FC = () => {
  const [categorias, setCategorias] = useState<CategoriaServicio[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [nombreNueva, setNombreNueva] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchCategorias = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getCategoriasServicio(false);
      setCategorias(res.data || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar las categorías de servicios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategorias();
  }, []);

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setNombreNueva('');
  };

  const handleCreateCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreNueva.trim()) return;

    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await api.createCategoriaServicio(nombreNueva.trim());
      setSuccessMsg(res.message || `Categoría "${nombreNueva.trim()}" creada exitosamente.`);
      handleCloseModal();
      setTimeout(() => setSuccessMsg(null), 3500);
      await fetchCategorias();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al crear la categoría');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActivo = async (cat: CategoriaServicio) => {
    setErrorMsg(null);
    try {
      const res = await api.toggleCategoriaServicioEstado(cat.id, !cat.activo);
      setSuccessMsg(res.message);
      setTimeout(() => setSuccessMsg(null), 3000);
      await fetchCategorias();
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo cambiar el estado de la categoría');
    }
  };

  const formatFecha = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      });
    } catch {
      return iso.slice(0, 10);
    }
  };

  const columns = useMemo<DataTableColumn<CategoriaServicio>[]>(
    () => [
      {
        key: 'nombre',
        header: 'Nombre de la Categoría',
        render: (cat) => (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                backgroundColor: cat.activo ? '#eff6ff' : '#f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Tag size={15} color={cat.activo ? '#2563eb' : '#94a3b8'} />
            </div>
            <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
              {cat.nombre}
            </span>
          </div>
        ),
      },
      {
        key: 'fecha',
        header: 'Fecha de Registro',
        render: (cat) => (
          <span style={{ color: '#64748b', fontSize: '0.85rem' }}>
            {formatFecha(cat.created_at)}
          </span>
        ),
      },
      {
        key: 'estado',
        header: 'Estado',
        render: (cat) => (
          <span
            style={{
              ...styles.statusBadge,
              backgroundColor: cat.activo ? '#dcfce7' : '#f1f5f9',
              color: cat.activo ? '#15803d' : '#64748b',
            }}
          >
            {cat.activo ? 'ACTIVA' : 'INACTIVA'}
          </span>
        ),
      },
      {
        key: 'acciones',
        header: 'Acciones',
        align: 'right',
        render: (cat) => (
          <button
            type="button"
            onClick={() => handleToggleActivo(cat)}
            style={{
              ...styles.toggleBtn,
              backgroundColor: cat.activo ? '#fff1f2' : '#eff6ff',
              borderColor: cat.activo ? '#fecdd3' : '#bfdbfe',
              color: cat.activo ? '#e11d48' : '#1d4ed8',
            }}
          >
            <Power size={13} />
            <span>{cat.activo ? 'Desactivar' : 'Activar'}</span>
          </button>
        ),
      },
    ],
    [categorias]
  );

  return (
    <div style={styles.container}>
      {/* Cabecera Superior con Botones Refrescar y + Nueva Categoría */}
      <div style={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Link to="/servicios" style={styles.backBtn} title="Volver a Lista de Servicios">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h2 style={styles.title}>Categorías de Servicios</h2>
            <p style={styles.subtitle}>
              Módulo Catálogo &bull; Crea, lista y activa o desactiva las categorías propias de tu negocio
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button onClick={fetchCategorias} style={styles.refreshBtn} type="button">
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            style={styles.primaryActionBtn}
            type="button"
          >
            <Plus size={17} />
            + Nueva Categoría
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
      <DataTable<CategoriaServicio>
        title="Categorías del Negocio"
        subtitle={`${categorias.filter((c) => c.activo).length} activas de ${categorias.length} registradas`}
        icon={<Tag size={20} color="#16a34a" />}
        iconBgColor="#f0fdf4"
        data={categorias}
        columns={columns}
        rowKey={(cat) => cat.id}
        rowStyle={(cat) => ({ opacity: cat.activo ? 1 : 0.68 })}
        searchPlaceholder="Buscar categoría por nombre o estado..."
        searchMatcher={(cat, q) =>
          [cat.nombre, cat.activo ? 'activa' : 'inactiva']
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        loading={loading}
        emptyIcon={<Tag size={36} color="#94a3b8" />}
        emptyMessage='No hay categorías registradas aún. Haz clic en "+ Nueva Categoría" para crear una.'
      />

      {/* Modal Emergente Centrado: + Nueva Categoría */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Nueva Categoría de Servicio"
        subtitle="Personaliza las agrupaciones disponibles en el catálogo de tu negocio"
        icon={<Tag size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="480px"
      >
        <form onSubmit={handleCreateCategoria} style={styles.form}>
          <div>
            <label style={styles.label}>Nombre de la Categoría *</label>
            <input
              type="text"
              required
              autoFocus
              maxLength={60}
              value={nombreNueva}
              onChange={(e) => setNombreNueva(e.target.value)}
              placeholder="Ej. Cabello, Estética Facial, Spa & Masajes, Cortes..."
              style={styles.input}
            />
          </div>

          <div style={styles.modalFooter}>
            <button type="button" onClick={handleCloseModal} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={saving} style={styles.saveBtn}>
              <Plus size={16} />
              <span>{saving ? 'Guardando...' : 'Registrar Categoría'}</span>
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
    gap: '0.75rem',
    alignItems: 'center',
    flexWrap: 'wrap',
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
  statusBadge: {
    display: 'inline-block',
    padding: '0.2rem 0.6rem',
    borderRadius: '999px',
    fontSize: '0.72rem',
    fontWeight: 700,
    textTransform: 'uppercase',
  },
  toggleBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.38rem 0.85rem',
    borderRadius: '6px',
    border: '1px solid',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.1rem',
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
    marginTop: '0.5rem',
    paddingTop: '1rem',
    borderTop: '1px solid #f1f5f9',
  },
  cancelBtn: {
    padding: '0.65rem 1.15rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  saveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    padding: '0.65rem 1.25rem',
    borderRadius: '8px',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

export default CategoriasServicioPage;

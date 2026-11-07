import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { CategoriaServicio } from '../types';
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

  const handleCreateCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreNueva.trim()) return;

    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await api.createCategoriaServicio(nombreNueva.trim());
      setSuccessMsg(res.message || `Categoría "${nombreNueva.trim()}" creada exitosamente.`);
      setNombreNueva('');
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

  return (
    <div style={styles.container}>
      {/* Cabecera */}
      <div style={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Link to="/servicios" style={styles.backBtn} title="Volver a Lista de Servicios">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h2 style={styles.title}>Categorías de Servicios</h2>
            <p style={styles.subtitle}>
              Módulo Catálogo &bull; Crea, lista y activa o desactiva las categorías propias de tu barbería
            </p>
          </div>
        </div>

        <button onClick={fetchCategorias} style={styles.refreshBtn} type="button">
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

      <div style={styles.grid}>
        {/* Panel 1: Crear Nueva Categoría */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={styles.iconCircle}>
              <Plus size={20} color="#2563eb" />
            </div>
            <div>
              <h3 style={styles.cardTitle}>Nueva Categoría</h3>
              <p style={styles.cardSubtitle}>Personaliza las agrupaciones de tu catálogo</p>
            </div>
          </div>

          <form onSubmit={handleCreateCategoria} style={styles.form}>
            <div>
              <label style={styles.label}>Nombre de la Categoría *</label>
              <input
                type="text"
                required
                maxLength={60}
                value={nombreNueva}
                onChange={(e) => setNombreNueva(e.target.value)}
                placeholder="Ej. Cortes Premium, Colorimetría, Facial..."
                style={styles.input}
              />
            </div>

            <button type="submit" disabled={saving} style={styles.saveBtn}>
              <Plus size={16} />
              <span>{saving ? 'Guardando...' : 'Registrar Categoría'}</span>
            </button>
          </form>
        </div>

        {/* Panel 2: Listado de Categorías de la Barbería */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ ...styles.iconCircle, backgroundColor: '#f0fdf4' }}>
              <Tag size={20} color="#16a34a" />
            </div>
            <div>
              <h3 style={styles.cardTitle}>Categorías de la Barbería</h3>
              <p style={styles.cardSubtitle}>
                {categorias.filter((c) => c.activo).length} activas de {categorias.length} registradas
              </p>
            </div>
          </div>

          {loading ? (
            <div style={styles.emptyBox}>
              <RefreshCw size={24} className="spinning" color="#2563eb" />
              <p style={{ marginTop: 8, color: '#64748b', fontSize: '0.88rem' }}>
                Cargando categorías...
              </p>
            </div>
          ) : categorias.length === 0 ? (
            <div style={styles.emptyBox}>
              <Tag size={36} color="#94a3b8" />
              <p style={{ marginTop: 8, color: '#64748b', fontSize: '0.88rem' }}>
                No hay categorías registradas aún.
              </p>
            </div>
          ) : (
            <div style={styles.listContainer}>
              {categorias.map((cat) => (
                <div
                  key={cat.id}
                  style={{
                    ...styles.rowItem,
                    opacity: cat.activo ? 1 : 0.65,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <Tag size={16} color={cat.activo ? '#2563eb' : '#94a3b8'} />
                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                      {cat.nombre}
                    </span>
                    <span
                      style={{
                        ...styles.statusBadge,
                        backgroundColor: cat.activo ? '#dcfce7' : '#f1f5f9',
                        color: cat.activo ? '#15803d' : '#64748b',
                      }}
                    >
                      {cat.activo ? 'ACTIVA' : 'INACTIVA'}
                    </span>
                  </div>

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
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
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
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
    gap: '1.5rem',
    alignItems: 'start',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.5rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
    marginBottom: '1.25rem',
  },
  iconCircle: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  cardSubtitle: {
    margin: '0.2rem 0 0 0',
    fontSize: '0.8rem',
    color: '#64748b',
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
  saveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '0.7rem 1.25rem',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  listContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.55rem',
  },
  rowItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.75rem',
    padding: '0.75rem 0.9rem',
    borderRadius: '8px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
  },
  statusBadge: {
    fontSize: '0.7rem',
    fontWeight: 700,
    padding: '0.15rem 0.5rem',
    borderRadius: '999px',
  },
  toggleBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.38rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptyBox: {
    textAlign: 'center',
    padding: '2.5rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
};


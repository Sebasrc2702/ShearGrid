import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Servicio, CategoriaServicio } from '../types';
import { 
  Scissors, 
  Plus, 
  Edit3, 
  Trash2, 
  Clock, 
  Sparkles, 
  Search, 
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Tag
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export const ServiciosPage: React.FC = () => {
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [categoriasTenant, setCategoriasTenant] = useState<CategoriaServicio[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('TODAS');
  const navigate = useNavigate();

  const fetchServicios = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [res, catRes] = await Promise.all([
        api.getServicios(),
        api.getCategoriasServicio(true).catch(() => ({ data: [] as CategoriaServicio[] })),
      ]);
      setServicios(res.data);
      setCategoriasTenant(catRes.data || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al cargar el catálogo de servicios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServicios();
  }, []);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleDelete = async (id: string, nombre: string) => {
    if (!window.confirm(`¿Está seguro de eliminar el servicio "${nombre}" del catálogo?`)) return;
    try {
      await api.deleteServicio(id);
      setSuccessMsg(`Servicio "${nombre}" eliminado exitosamente.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchServicios();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al eliminar el servicio');
    }
  };

  const filteredServicios = servicios.filter((s) => {
    const matchesSearch = s.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.descripcion || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = selectedCategory === 'TODAS' || (s.categoria || '').toUpperCase() === selectedCategory.toUpperCase();
    return matchesSearch && matchesCat;
  });

  const categories = [
    'TODAS',
    ...Array.from(
      new Set([
        ...categoriasTenant.map((c) => c.nombre),
        ...servicios.map((s) => s.categoria).filter((c): c is string => Boolean(c)),
      ])
    ),
  ];

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Lista de Servicios</h2>
          <p style={styles.subtitle}>
            Módulo Catálogo &bull; Servicios configurados para reservas y atención
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button onClick={fetchServicios} style={styles.refreshBtn}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <Link to="/servicios/categorias" style={{ ...styles.refreshBtn, textDecoration: 'none', color: '#1d4ed8', borderColor: '#bfdbfe', backgroundColor: '#eff6ff', fontWeight: 600 }}>
            <Tag size={16} />
            Categorías
          </Link>
          <Link to="/servicios/nuevo" style={styles.createBtn}>
            <Plus size={18} />
            Registrar Servicio
          </Link>
        </div>
      </div>

      {/* Alertas */}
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

      {/* Filtros */}
      <div style={styles.filterBar}>
        <div style={styles.searchBox}>
          <Search size={18} color="#94a3b8" />
          <input 
            type="text" 
            placeholder="Buscar por nombre o descripción..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={styles.searchInput}
          />
        </div>
        <div style={styles.categoryPills}>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{
                ...styles.pillBtn,
                backgroundColor: selectedCategory === cat ? '#0f172a' : '#f1f5f9',
                color: selectedCategory === cat ? '#ffffff' : '#475569',
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grid de Servicios */}
      {loading ? (
        <div style={styles.loadingBox}>
          <RefreshCw size={24} className="spinning" color="#2563eb" />
          <p>Cargando catálogo de servicios...</p>
        </div>
      ) : filteredServicios.length > 0 ? (
        <div style={styles.cardsGrid}>
          {filteredServicios.map((s) => (
            <div key={s.id} style={styles.serviceCard}>
              <div style={styles.cardTop}>
                <div style={styles.cardCategoryBadge}>
                  {s.categoria || 'Servicio'}
                </div>
                {s.popular && (
                  <span style={styles.popularBadge}>
                    <Sparkles size={12} /> Popular
                  </span>
                )}
              </div>

              <h3 style={styles.cardTitle}>{s.nombre}</h3>
              <p style={styles.cardDesc}>
                {s.descripcion || 'Sin descripción detallada para este servicio.'}
              </p>

              <div style={styles.cardMetrics}>
                <div style={styles.metricItem}>
                  <Clock size={16} color="#64748b" />
                  <span>{s.duracion_minutos} minutos</span>
                </div>
                <div style={styles.priceTag}>
                  {formatCurrency(Number(s.precio_referencial))}
                </div>
              </div>

              <div style={styles.cardActions}>
                <button 
                  onClick={() => navigate(`/servicios/${s.id}/editar`)}
                  style={styles.editBtn}
                  title="Editar servicio"
                >
                  <Edit3 size={15} /> Editar
                </button>
                <button 
                  onClick={() => handleDelete(s.id, s.nombre)}
                  style={styles.deleteBtn}
                  title="Eliminar servicio"
                >
                  <Trash2 size={15} /> Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={styles.emptyBox}>
          <Scissors size={48} color="#94a3b8" />
          <h4 style={{ margin: '0.75rem 0 0.25rem 0', color: '#1e293b' }}>
            No se encontraron servicios
          </h4>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Ajusta los filtros o haz clic en "Registrar Servicio" para agregar uno.
          </p>
          <Link to="/servicios/nuevo" style={styles.emptyCreateBtn}>
            <Plus size={16} /> Registrar Servicio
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
  createBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#0f172a',
    border: 'none',
    color: '#ffffff',
    padding: '0.5rem 1.15rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
    textDecoration: 'none',
  },
  emptyCreateBtn: {
    marginTop: '1rem',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    padding: '0.6rem 1.25rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
    textDecoration: 'none',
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
  filterBar: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '1rem',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    padding: '1rem 1.25rem',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '0.45rem 0.85rem',
    flex: '1',
    minWidth: '260px',
  },
  searchInput: {
    border: 'none',
    background: 'transparent',
    outline: 'none',
    fontSize: '0.9rem',
    width: '100%',
    color: '#0f172a',
  },
  categoryPills: {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap',
  },
  pillBtn: {
    padding: '0.4rem 0.85rem',
    borderRadius: '9999px',
    border: 'none',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
    gap: '1.25rem',
  },
  serviceCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.25rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
    display: 'flex',
    flexDirection: 'column',
  },
  cardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.75rem',
  },
  cardCategoryBadge: {
    backgroundColor: '#f1f5f9',
    color: '#475569',
    padding: '0.2rem 0.6rem',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 600,
    textTransform: 'uppercase',
  },
  popularBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    backgroundColor: '#fef3c7',
    color: '#b45309',
    padding: '0.2rem 0.5rem',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  cardTitle: {
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: '0 0 0.5rem 0',
  },
  cardDesc: {
    fontSize: '0.85rem',
    color: '#64748b',
    margin: '0 0 1rem 0',
    flex: '1',
    lineHeight: 1.45,
  },
  cardMetrics: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '0.75rem',
    borderTop: '1px solid #f1f5f9',
    marginBottom: '1rem',
  },
  metricItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.35rem',
    fontSize: '0.85rem',
    color: '#64748b',
  },
  priceTag: {
    fontSize: '1.2rem',
    fontWeight: 800,
    color: '#0f172a',
  },
  cardActions: {
    display: 'flex',
    gap: '0.5rem',
  },
  editBtn: {
    flex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    color: '#334155',
    padding: '0.45rem',
    borderRadius: '6px',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  deleteBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
    backgroundColor: '#fff1f2',
    border: '1px solid #fecdd3',
    color: '#e11d48',
    padding: '0.45rem 0.75rem',
    borderRadius: '6px',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '3rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.75rem',
    color: '#64748b',
  },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '3rem',
    textAlign: 'center',
    border: '1px solid #f1f5f9',
  },
};

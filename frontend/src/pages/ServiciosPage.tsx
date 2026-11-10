import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Servicio, CategoriaServicio } from '../types';
import { DataTable, DataTableColumn } from '../components/DataTable';
import {
  Scissors,
  Plus,
  Edit3,
  Trash2,
  Clock,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Tag,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export const ServiciosPage: React.FC = () => {
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [categoriasTenant, setCategoriasTenant] = useState<CategoriaServicio[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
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
      setServicios(res.data || []);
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

  const filteredByCategory = useMemo(() => {
    return servicios.filter(
      (s) =>
        selectedCategory === 'TODAS' ||
        (s.categoria || '').toUpperCase() === selectedCategory.toUpperCase()
    );
  }, [servicios, selectedCategory]);

  const categories = useMemo(
    () => [
      'TODAS',
      ...Array.from(
        new Set([
          ...categoriasTenant.map((c) => c.nombre),
          ...servicios.map((s) => s.categoria).filter((c): c is string => Boolean(c)),
        ])
      ),
    ],
    [categoriasTenant, servicios]
  );

  const columns = useMemo<DataTableColumn<Servicio>[]>(
    () => [
      {
        key: 'servicio',
        header: 'Servicio & Descripción',
        width: '36%',
        render: (s) => (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.94rem' }}>
                {s.nombre}
              </span>
              {s.popular && (
                <span style={styles.popularBadge}>
                  <Sparkles size={11} /> Popular
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
              {s.descripcion || 'Sin descripción detallada.'}
            </div>
          </div>
        ),
      },
      {
        key: 'categoria',
        header: 'Categoría',
        render: (s) => (
          <span style={styles.cardCategoryBadge}>{s.categoria || 'Servicio'}</span>
        ),
      },
      {
        key: 'duracion',
        header: 'Duración',
        render: (s) => (
          <div style={styles.metricItem}>
            <Clock size={15} color="#64748b" />
            <span>{s.duracion_minutos} min</span>
          </div>
        ),
      },
      {
        key: 'precio',
        header: 'Precio',
        render: (s) => (
          <span style={styles.priceTag}>{formatCurrency(Number(s.precio_referencial))}</span>
        ),
      },
      {
        key: 'acciones',
        header: 'Acciones',
        align: 'right',
        render: (s) => (
          <div style={{ display: 'inline-flex', gap: '0.45rem', justifyContent: 'flex-end' }}>
            <button
              onClick={() => navigate(`/servicios/${s.id}/editar`)}
              style={styles.editBtn}
              title="Editar servicio"
            >
              <Edit3 size={14} /> Editar
            </button>
            <button
              onClick={() => handleDelete(s.id, s.nombre)}
              style={styles.deleteBtn}
              title="Eliminar servicio"
            >
              <Trash2 size={14} /> Eliminar
            </button>
          </div>
        ),
      },
    ],
    [servicios]
  );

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
          <Link
            to="/servicios/categorias"
            style={{
              ...styles.refreshBtn,
              textDecoration: 'none',
              color: '#1d4ed8',
              borderColor: '#bfdbfe',
              backgroundColor: '#eff6ff',
              fontWeight: 600,
            }}
          >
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

      {/* Tabla de Servicios con Buscador, Filtro por Categoría y Paginación */}
      <DataTable<Servicio>
        title="Catálogo de Servicios"
        subtitle={`${filteredByCategory.length} servicios listados`}
        icon={<Scissors size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        subHeaderBanner={
          <div style={styles.categoryPills}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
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
        }
        data={filteredByCategory}
        columns={columns}
        rowKey={(s) => s.id}
        searchPlaceholder="Buscar por nombre, categoría o descripción..."
        searchMatcher={(s, q) =>
          [s.nombre, s.categoria, s.descripcion, s.precio_referencial, s.duracion_minutos]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        loading={loading}
        emptyIcon={<Scissors size={40} color="#94a3b8" />}
        emptyMessage="No se encontraron servicios registrados en el catálogo."
        emptyAction={
          <Link to="/servicios/nuevo" style={styles.emptyCreateBtn}>
            <Plus size={16} /> Registrar Servicio
          </Link>
        }
      />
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
    marginTop: '0.85rem',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    padding: '0.55rem 1.15rem',
    borderRadius: '8px',
    fontSize: '0.84rem',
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
  categoryPills: {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap',
  },
  pillBtn: {
    padding: '0.4rem 0.85rem',
    borderRadius: '9999px',
    border: 'none',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  cardCategoryBadge: {
    backgroundColor: '#f1f5f9',
    color: '#475569',
    padding: '0.22rem 0.6rem',
    borderRadius: '6px',
    fontSize: '0.74rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    display: 'inline-block',
  },
  popularBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    backgroundColor: '#fef3c7',
    color: '#b45309',
    padding: '0.18rem 0.5rem',
    borderRadius: '6px',
    fontSize: '0.72rem',
    fontWeight: 700,
  },
  metricItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    fontSize: '0.85rem',
    color: '#475569',
    fontWeight: 600,
  },
  priceTag: {
    fontSize: '0.95rem',
    fontWeight: 800,
    color: '#0f172a',
  },
  editBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    color: '#334155',
    padding: '0.4rem 0.75rem',
    borderRadius: '6px',
    fontSize: '0.78rem',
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
    padding: '0.4rem 0.75rem',
    borderRadius: '6px',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

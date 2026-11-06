import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { DashboardResumen } from '../types';
import { 
  Calendar, 
  Scissors, 
  Users, 
  DollarSign, 
  RefreshCw, 
  Clock, 
  ArrowRight,
  Sparkles,
  Phone,
  AlertCircle
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const DashboardPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [resumen, setResumen] = useState<DashboardResumen | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getDashboard();
      setResumen(res.data);
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo comunicar con el backend API');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const kpis = resumen?.kpis || {
    citasHoy: 0,
    citasConfirmadas: 0,
    serviciosActivos: 0,
    barberosActivos: 0,
    ingresosEstimadosHoy: 0,
    estadoCuentaTenant: 'ACTIVO',
    nombreTenant: 'BarberFlow Studio'
  };

  return (
    <div style={styles.container}>
      {/* Barra superior de bienvenida y estado */}
      <div style={styles.statusBar}>
        <div>
          <h2 style={styles.pageTitle}>
            ¡Bienvenido(a), {currentUser?.nombre || 'Usuario'}! 💈
          </h2>
          <p style={styles.pageSubtitle}>
            {kpis.nombreTenant || 'BarberFlow Studio'} &bull; Tablero de Operaciones en Tiempo Real
          </p>
        </div>
        <div style={styles.statusRight}>
          <div style={{
            ...styles.badgeSource,
            backgroundColor: errorMsg ? '#fee2e2' : '#dcfce7',
            color: errorMsg ? '#991b1b' : '#15803d',
            border: `1px solid ${errorMsg ? '#fca5a5' : '#86efac'}`,
          }}>
            <span style={{
              ...styles.dot,
              backgroundColor: errorMsg ? '#ef4444' : '#22c55e',
            }}></span>
            {errorMsg ? 'Desconectado' : 'Barbería Operativa'}
          </div>
          <button 
            onClick={fetchData} 
            style={styles.refreshBtn}
            title="Recargar datos"
          >
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
        </div>
      </div>

      {errorMsg && (
        <div style={styles.errorBox}>
          <AlertCircle size={20} color="#dc2626" />
          <div>
            <strong>Error de sincronización:</strong> {errorMsg}
          </div>
        </div>
      )}

      {/* Tarjetas de Métricas Principales (KPIs) */}
      <div style={styles.kpiGrid}>
        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Citas Programadas Hoy</span>
            <div style={{ ...styles.kpiIconBox, backgroundColor: '#eff6ff', color: '#2563eb' }}>
              <Calendar size={20} />
            </div>
          </div>
          <div style={styles.kpiValue}>{kpis.citasHoy}</div>
          <div style={styles.kpiFooter}>
            <span style={{ color: '#16a34a', fontWeight: 600 }}>{kpis.citasConfirmadas} confirmadas</span>
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Ingresos Estimados Hoy</span>
            <div style={{ ...styles.kpiIconBox, backgroundColor: '#f0fdf4', color: '#16a34a' }}>
              <DollarSign size={20} />
            </div>
          </div>
          <div style={styles.kpiValue}>{formatCurrency(kpis.ingresosEstimadosHoy)}</div>
          <div style={styles.kpiFooter}>
            <span>Proyección según agenda activa</span>
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Servicios en Catálogo</span>
            <div style={{ ...styles.kpiIconBox, backgroundColor: '#faf5ff', color: '#9333ea' }}>
              <Scissors size={20} />
            </div>
          </div>
          <div style={styles.kpiValue}>{kpis.serviciosActivos}</div>
          <div style={styles.kpiFooter}>
            <Link to="/dashboard/servicios" style={styles.cardLink}>
              Gestionar catálogo &rarr;
            </Link>
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Barberos en Turno</span>
            <div style={{ ...styles.kpiIconBox, backgroundColor: '#fff7ed', color: '#ea580c' }}>
              <Users size={20} />
            </div>
          </div>
          <div style={styles.kpiValue}>{kpis.barberosActivos}</div>
          <div style={styles.kpiFooter}>
            <Link to="/dashboard/negocio" style={styles.cardLink}>
              Ver horarios de turno &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Contenido en dos columnas: Próximas Citas y Servicios Populares */}
      <div style={styles.mainGrid}>
        {/* Columna Izquierda: Agenda del Día */}
        <div style={styles.sectionCard}>
          <div style={styles.sectionHeader}>
            <div>
              <h3 style={styles.sectionTitle}>Agenda de Citas para Hoy</h3>
              <p style={styles.sectionSubtitle}>Turnos y citas programadas en tiempo real</p>
            </div>
            <Link to="/dashboard/agenda" style={styles.actionBtn}>
              Ver Agenda Completa
              <ArrowRight size={16} />
            </Link>
          </div>

          {resumen?.citasProximas && resumen.citasProximas.length > 0 ? (
            <div style={styles.tableContainer}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Hora</th>
                    <th style={styles.th}>Cliente</th>
                    <th style={styles.th}>Servicio</th>
                    <th style={styles.th}>Barbero</th>
                    <th style={styles.th}>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {resumen.citasProximas.map((cita) => (
                    <tr key={cita.id} style={styles.tr}>
                      <td style={styles.td}>
                        <div style={styles.timeBadge}>
                          <Clock size={14} />
                          {cita.hora_inicio?.slice(0, 5)}
                        </div>
                      </td>
                      <td style={styles.td}>
                        <div style={{ fontWeight: 600, color: '#1e293b' }}>
                          {cita.cliente_nombre || 'Cliente sin registrar'}
                        </div>
                        {cita.cliente_telefono && (
                          <div style={styles.clientPhone}>
                            <Phone size={12} />
                            {cita.cliente_telefono}
                          </div>
                        )}
                      </td>
                      <td style={styles.td}>
                        <div style={{ fontWeight: 500 }}>{cita.servicio_nombre || 'Servicio General'}</div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {formatCurrency(Number(cita.precio_servicio || 0))}
                        </div>
                      </td>
                      <td style={styles.td}>
                        <span style={styles.barberTag}>
                          {cita.barbero_nombre || 'Asignado'}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <span style={{
                          ...styles.statusTag,
                          backgroundColor: cita.estado === 'CONFIRMADA' ? '#dcfce7' : '#f1f5f9',
                          color: cita.estado === 'CONFIRMADA' ? '#15803d' : '#475569',
                          border: `1px solid ${cita.estado === 'CONFIRMADA' ? '#bbf7d0' : '#e2e8f0'}`,
                        }}>
                          {cita.estado}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={styles.emptyState}>
              <Calendar size={40} color="#94a3b8" />
              <p style={{ marginTop: '0.75rem', fontWeight: 600, color: '#475569' }}>
                No hay más citas programadas para hoy
              </p>
              <Link to="/dashboard/agenda" style={styles.emptyActionBtn}>
                Agendar una nueva cita
              </Link>
            </div>
          )}
        </div>

        {/* Columna Derecha: Catálogo de Servicios Destacados */}
        <div style={styles.sectionCard}>
          <div style={styles.sectionHeader}>
            <div>
              <h3 style={styles.sectionTitle}>Servicios Más Populares</h3>
              <p style={styles.sectionSubtitle}>Top tratamientos y cortes de la barbería</p>
            </div>
            <Link to="/dashboard/servicios" style={styles.actionBtn}>
              Ver Catálogo
              <ArrowRight size={16} />
            </Link>
          </div>

          <div style={styles.servicesList}>
            {resumen?.serviciosPopulares && resumen.serviciosPopulares.length > 0 ? (
              resumen.serviciosPopulares.map((s) => (
                <div key={s.id} style={styles.serviceItem}>
                  <div style={styles.serviceIcon}>
                    <Scissors size={20} color="#d97706" />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontWeight: 600, color: '#0f172a' }}>{s.nombre}</span>
                      {s.popular && (
                        <span style={styles.popularBadge}>
                          <Sparkles size={11} /> Top
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {s.categoria} &bull; {s.duracion_minutos} min
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '1.05rem' }}>
                    {formatCurrency(Number(s.precio_referencial))}
                  </div>
                </div>
              ))
            ) : (
              <p style={{ color: '#64748b', textAlign: 'center', padding: '2rem' }}>
                No se han registrado servicios en el catálogo.
              </p>
            )}
          </div>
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
  statusBar: {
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
  pageTitle: {
    fontSize: '1.4rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  pageSubtitle: {
    fontSize: '0.9rem',
    color: '#64748b',
    margin: '0.25rem 0 0 0',
  },
  statusRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  badgeSource: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.35rem 0.75rem',
    borderRadius: '9999px',
    fontSize: '0.85rem',
    fontWeight: 600,
  },
  dot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  },
  refreshBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    color: '#334155',
    padding: '0.45rem 0.9rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 500,
    cursor: 'pointer',
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    padding: '1rem',
    color: '#991b1b',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
    gap: '1.25rem',
  },
  kpiCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.25rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    border: '1px solid #f1f5f9',
  },
  kpiHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiLabel: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#64748b',
  },
  kpiIconBox: {
    width: '38px',
    height: '38px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: '1.85rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: '0.75rem 0 0.5rem 0',
  },
  kpiFooter: {
    fontSize: '0.8rem',
    color: '#64748b',
  },
  cardLink: {
    color: '#2563eb',
    textDecoration: 'none',
    fontWeight: 600,
  },
  mainGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
    gap: '1.5rem',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.5rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
    display: 'flex',
    flexDirection: 'column',
  },
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1.25rem',
  },
  sectionTitle: {
    fontSize: '1.1rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  sectionSubtitle: {
    fontSize: '0.85rem',
    color: '#64748b',
    margin: '0.2rem 0 0 0',
  },
  actionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    color: '#2563eb',
    fontSize: '0.85rem',
    fontWeight: 600,
    textDecoration: 'none',
  },
  tableContainer: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  trHead: {
    borderBottom: '1px solid #e2e8f0',
  },
  th: {
    padding: '0.75rem 0.5rem',
    fontSize: '0.75rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#64748b',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '0.85rem 0.5rem',
    fontSize: '0.85rem',
    color: '#334155',
    verticalAlign: 'middle',
  },
  timeBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    backgroundColor: '#f1f5f9',
    padding: '0.25rem 0.5rem',
    borderRadius: '6px',
    fontWeight: 600,
    color: '#0f172a',
    fontSize: '0.8rem',
  },
  clientPhone: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    fontSize: '0.75rem',
    color: '#64748b',
    marginTop: '0.15rem',
  },
  barberTag: {
    backgroundColor: '#e0f2fe',
    color: '#0284c7',
    padding: '0.2rem 0.5rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: 600,
  },
  statusTag: {
    display: 'inline-block',
    padding: '0.25rem 0.6rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: 600,
  },
  servicesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.85rem',
  },
  serviceItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    padding: '0.85rem',
    borderRadius: '8px',
    backgroundColor: '#f8fafc',
    border: '1px solid #f1f5f9',
  },
  serviceIcon: {
    width: '42px',
    height: '42px',
    borderRadius: '8px',
    backgroundColor: '#fef3c7',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popularBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.2rem',
    backgroundColor: '#fef3c7',
    color: '#b45309',
    padding: '0.1rem 0.4rem',
    borderRadius: '4px',
    fontSize: '0.7rem',
    fontWeight: 700,
  },
  emptyState: {
    padding: '3rem 1rem',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActionBtn: {
    marginTop: '1rem',
    padding: '0.5rem 1rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    borderRadius: '6px',
    textDecoration: 'none',
    fontSize: '0.85rem',
    fontWeight: 600,
  },
};

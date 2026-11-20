import React, { useEffect, useState, useMemo } from 'react';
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
  Phone, 
  AlertCircle,
  Building2,
  CheckCircle2,
  CalendarCheck,
  ShieldCheck,
  UserCheck,
  Sparkles,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Search,
  MessageCircle,
  PlusCircle,
} from 'lucide-react';
import { crearEnlaceWhatsApp, mensajeCita } from '../utils/whatsapp';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getEffectiveRole, isBarberUser, isSuperAdminRole } from '../utils/roles';
import { useRubroConfig, formatRoleDisplay } from '../utils/rubro';
import { RegistrarMiBarberiaModal } from '../components/RegistrarMiBarberiaModal';

/** Botón que abre WhatsApp con el cliente de la cita y un mensaje ya escrito. */
const BotonContactar: React.FC<{
  cita: { cliente_telefono?: string | null; cliente_nombre?: string | null; servicio_nombre?: string | null; fecha?: string | null; hora_inicio?: string | null };
  negocioNombre?: string;
}> = ({ cita, negocioNombre }) => {
  const url = crearEnlaceWhatsApp(
    cita.cliente_telefono,
    mensajeCita({
      clienteNombre: cita.cliente_nombre,
      servicioNombre: cita.servicio_nombre,
      fecha: cita.fecha,
      horaInicio: cita.hora_inicio,
      negocioNombre,
    })
  );
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Escribir por WhatsApp a ${cita.cliente_nombre || 'el cliente'}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        backgroundColor: '#25d366',
        color: '#ffffff',
        padding: '0.3rem 0.65rem',
        borderRadius: 6,
        fontSize: '0.75rem',
        fontWeight: 600,
        textDecoration: 'none',
        whiteSpace: 'nowrap',
      }}
    >
      <MessageCircle size={13} /> Contactar
    </a>
  );
};

export const DashboardPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [resumen, setResumen] = useState<DashboardResumen | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const rol = getEffectiveRole(currentUser);
  const isSuperAdmin = isSuperAdminRole(currentUser);
  const isBarber = isBarberUser(currentUser);
  const isAdminOrOwner = ['ADMIN', 'OWNER'].includes(rol);
  const isOwnerWithoutTenant = isAdminOrOwner && !currentUser?.tenant_id;
  const [isRegisterBarberiaModalOpen, setIsRegisterBarberiaModalOpen] = useState(false);
  const { rubro } = useRubroConfig(currentUser?.tenant_id);
  const profSing = rubro.profesionalSingular || 'Especialista';
  const profPlur = rubro.profesionalPlural || 'Especialistas';

  // Estados de paginación y búsqueda para ADMIN / OWNER
  const [agendaPage, setAgendaPage] = useState(1);
  const [agendaSearch, setAgendaSearch] = useState('');
  const [agendaEstadoFilter, setAgendaEstadoFilter] = useState<'TODOS' | 'CONFIRMADA' | 'PENDIENTE'>('TODOS');
  const agendaPageSize = 5;

  const [barberosPage, setBarberosPage] = useState(1);
  const barberosPageSize = 4;

  // Estados de paginación y búsqueda para SUPERADMIN
  const [tenantsPage, setTenantsPage] = useState(1);
  const [tenantsSearch, setTenantsSearch] = useState('');
  const tenantsPageSize = 5;

  const [usuariosPage, setUsuariosPage] = useState(1);
  const [usuariosSearch, setUsuariosSearch] = useState('');
  const usuariosPageSize = 5;

  // Estados de paginación para BARBER
  const [barberPage, setBarberPage] = useState(1);
  const [barberSearch, setBarberSearch] = useState('');
  const barberPageSize = 5;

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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // El backend arma la URL de Google para el usuario de la sesión; aquí solo se redirige a ella
  const handleConnectGoogleCalendar = async () => {
    try {
      window.location.href = await api.getGoogleAuthUrl('/dashboard');
    } catch (err: any) {
      alert(err.message || 'No se pudo iniciar la vinculación con Google Calendar');
    }
  };

  const kpis = resumen?.kpis || {
    citasHoy: 0,
    citasConfirmadas: 0,
    serviciosActivos: 0,
    barberosActivos: 0,
    ingresosEstimadosHoy: 0,
    estadoCuentaTenant: 'ACTIVO',
    nombreTenant: 'ShearGrid Studio',
  };

  // Filtrado y paginación para Agenda Admin
  const filteredAgenda = useMemo(() => {
    const list = resumen?.citasProximas || [];
    return list.filter((cita) => {
      const matchesSearch =
        !agendaSearch.trim() ||
        (cita.cliente_nombre || '').toLowerCase().includes(agendaSearch.toLowerCase()) ||
        (cita.servicio_nombre || '').toLowerCase().includes(agendaSearch.toLowerCase()) ||
        ((cita as any).barbero_nombre || '').toLowerCase().includes(agendaSearch.toLowerCase());
      const matchesEstado =
        agendaEstadoFilter === 'TODOS' ||
        cita.estado.toUpperCase() === agendaEstadoFilter;
      return matchesSearch && matchesEstado;
    });
  }, [resumen?.citasProximas, agendaSearch, agendaEstadoFilter]);

  const totalAgendaPages = Math.ceil(filteredAgenda.length / agendaPageSize) || 1;
  const paginatedAgenda = useMemo(() => {
    const start = (agendaPage - 1) * agendaPageSize;
    return filteredAgenda.slice(start, start + agendaPageSize);
  }, [filteredAgenda, agendaPage, agendaPageSize]);

  // Paginación para Barberos en Turno Admin
  const allBarberos = resumen?.barberosList || [];
  const totalBarberosPages = Math.ceil(allBarberos.length / barberosPageSize) || 1;
  const paginatedBarberos = useMemo(() => {
    const start = (barberosPage - 1) * barberosPageSize;
    return allBarberos.slice(start, start + barberosPageSize);
  }, [allBarberos, barberosPage, barberosPageSize]);

  // Filtrado y paginación para Superadmin - Tenants
  const filteredTenants = useMemo(() => {
    const list = resumen?.ultimosTenants || [];
    return list.filter((t: any) =>
      !tenantsSearch.trim() ||
      (t.nombre_comercial || '').toLowerCase().includes(tenantsSearch.toLowerCase()) ||
      (t.slug || '').toLowerCase().includes(tenantsSearch.toLowerCase())
    );
  }, [resumen?.ultimosTenants, tenantsSearch]);
  const totalTenantsPages = Math.ceil(filteredTenants.length / tenantsPageSize) || 1;
  const paginatedTenants = useMemo(() => {
    const start = (tenantsPage - 1) * tenantsPageSize;
    return filteredTenants.slice(start, start + tenantsPageSize);
  }, [filteredTenants, tenantsPage, tenantsPageSize]);

  // Filtrado y paginación para Superadmin - Usuarios
  const filteredUsuarios = useMemo(() => {
    const list = resumen?.ultimosUsuarios || [];
    return list.filter((u: any) =>
      !usuariosSearch.trim() ||
      (u.nombre_completo || '').toLowerCase().includes(usuariosSearch.toLowerCase()) ||
      (u.correo || '').toLowerCase().includes(usuariosSearch.toLowerCase()) ||
      (u.rol || '').toLowerCase().includes(usuariosSearch.toLowerCase())
    );
  }, [resumen?.ultimosUsuarios, usuariosSearch]);
  const totalUsuariosPages = Math.ceil(filteredUsuarios.length / usuariosPageSize) || 1;
  const paginatedUsuarios = useMemo(() => {
    const start = (usuariosPage - 1) * usuariosPageSize;
    return filteredUsuarios.slice(start, start + usuariosPageSize);
  }, [filteredUsuarios, usuariosPage, usuariosPageSize]);

  // Filtrado y paginación para Barbero personal
  const filteredBarberCitas = useMemo(() => {
    const list = resumen?.citasProximas || [];
    return list.filter((cita) =>
      !barberSearch.trim() ||
      (cita.cliente_nombre || '').toLowerCase().includes(barberSearch.toLowerCase()) ||
      (cita.servicio_nombre || '').toLowerCase().includes(barberSearch.toLowerCase())
    );
  }, [resumen?.citasProximas, barberSearch]);
  const totalBarberPages = Math.ceil(filteredBarberCitas.length / barberPageSize) || 1;
  const paginatedBarberCitas = useMemo(() => {
    const start = (barberPage - 1) * barberPageSize;
    return filteredBarberCitas.slice(start, start + barberPageSize);
  }, [filteredBarberCitas, barberPage, barberPageSize]);

  return (
    <div style={styles.container}>
      {/* ===================================================================== */}
      {/* BARRA SUPERIOR DE BIENVENIDA Y ESTADO GENERAL                         */}
      {/* ===================================================================== */}
      <div style={styles.statusBar}>
        <div>
          <h2 style={styles.pageTitle}>
            {isSuperAdmin
              ? 'Panel Global de Administración 🌐'
              : isBarber
              ? `¡Hola, ${currentUser?.nombre || profSing}! ✨`
              : `¡Bienvenido(a), ${currentUser?.nombre || 'Administrador'}! ✨`}
          </h2>
          <p style={styles.pageSubtitle}>
            {isSuperAdmin
              ? 'Control de la plataforma y gestión general del sistema'
              : isBarber
              ? `${kpis.nombreTenant || 'ShearGrid Studio'} • Tu Espacio Personal de Citas`
              : `${kpis.nombreTenant || 'ShearGrid Studio'} • Tablero Operativo del Negocio`}
          </p>
        </div>

        <div style={styles.statusRight}>
          <div
            style={{
              ...styles.badgeSource,
              backgroundColor: errorMsg ? '#fee2e2' : '#dcfce7',
              color: errorMsg ? '#991b1b' : '#15803d',
              border: `1px solid ${errorMsg ? '#fca5a5' : '#86efac'}`,
            }}
          >
            <span
              style={{
                ...styles.dot,
                backgroundColor: errorMsg ? '#ef4444' : '#22c55e',
              }}
            ></span>
            {errorMsg ? 'Desconectado' : isSuperAdmin ? 'Plataforma Activa' : `${rubro.negocioSingular} Operativo`}
          </div>

          <button onClick={fetchData} style={styles.refreshBtn} title="Recargar métricas">
            <RefreshCw size={15} className={loading ? 'spinning' : ''} />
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

      {/* ===================================================================== */}
      {/* 1. VISTA SUPERADMIN: CONTROL MULTI-TENANT Y USUARIOS GLOBALES         */}
      {/* ===================================================================== */}
      {isSuperAdmin && (
        <>
          <div style={styles.kpiGrid}>
            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>Negocios Registrados</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#eff6ff', color: '#2563eb' }}>
                  <Building2 size={20} />
                </div>
              </div>
              <div style={styles.kpiValue}>{kpis.totalTenants ?? 0}</div>
              <div style={styles.kpiFooter}>
                <span style={{ color: '#16a34a', fontWeight: 600 }}>
                  {kpis.tenantsActivos ?? 0} establecimientos activos
                </span>
              </div>
            </div>

            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>Usuarios Globales</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#f0fdf4', color: '#16a34a' }}>
                  <Users size={20} />
                </div>
              </div>
              <div style={styles.kpiValue}>{kpis.totalUsuarios ?? 0}</div>
              <div style={styles.kpiFooter}>
                <span style={{ color: '#16a34a', fontWeight: 600 }}>
                  {kpis.usuariosActivos ?? 0} cuentas operativas
                </span>
              </div>
            </div>

            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>Seguridad por Negocio</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#faf5ff', color: '#9333ea' }}>
                  <ShieldCheck size={20} />
                </div>
              </div>
              <div style={{ ...styles.kpiValue, fontSize: '1.4rem', color: '#15803d' }}>Activa</div>
              <div style={styles.kpiFooter}>
                <span>Datos aislados por establecimiento</span>
              </div>
            </div>

            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>Accesos Rápidos</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#fff7ed', color: '#ea580c' }}>
                  <ArrowRight size={20} />
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                <Link to="/admin/barberias" style={styles.cardLink}>
                  &bull; Gestionar Negocios &rarr;
                </Link>
                <Link to="/admin/usuarios" style={styles.cardLink}>
                  &bull; Gestionar Usuarios &rarr;
                </Link>
              </div>
            </div>
          </div>

          {/* Tablas de negocios recientes y usuarios */}
          <div style={styles.mainGrid}>
            <div style={styles.sectionCard}>
              <div style={styles.sectionHeader}>
                <div>
                  <h3 style={styles.sectionTitle}>Negocios Registrados</h3>
                  <p style={styles.sectionSubtitle}>Establecimientos dados de alta en la plataforma</p>
                </div>
                <div style={styles.searchBoxSmall}>
                  <Search size={14} color="#94a3b8" />
                  <input
                    type="text"
                    placeholder="Buscar negocio..."
                    value={tenantsSearch}
                    onChange={(e) => {
                      setTenantsSearch(e.target.value);
                      setTenantsPage(1);
                    }}
                    style={styles.searchInputSmall}
                  />
                </div>
              </div>

              {paginatedTenants.length > 0 ? (
                <div style={styles.tableContainer}>
                  <table style={styles.table}>
                    <thead>
                      <tr style={styles.trHead}>
                        <th style={styles.th}>Establecimiento</th>
                        <th style={styles.th}>Enlace (Slug)</th>
                        <th style={styles.th}>Teléfono</th>
                        <th style={styles.th}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedTenants.map((t: any) => (
                        <tr key={t.id} style={styles.tr}>
                          <td style={styles.td}>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{t.nombre_comercial}</div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>{t.direccion || 'Sin dirección'}</div>
                          </td>
                          <td style={styles.td}>
                            <code style={styles.slugCode}>/{t.slug}</code>
                          </td>
                          <td style={styles.td}>{t.telefono || 'N/A'}</td>
                          <td style={styles.td}>
                            <span style={styles.activeBadge}>{t.estado_cuenta || 'ACTIVO'}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Paginador Tenants */}
                  <div style={styles.paginationBar}>
                    <span style={styles.paginationInfo}>
                      Página {tenantsPage} de {totalTenantsPages} ({filteredTenants.length} negocios)
                    </span>
                    <div style={styles.paginationBtns}>
                      <button
                        type="button"
                        disabled={tenantsPage <= 1}
                        onClick={() => setTenantsPage((p) => Math.max(1, p - 1))}
                        style={{ ...styles.pageBtn, opacity: tenantsPage <= 1 ? 0.4 : 1 }}
                      >
                        <ChevronLeft size={16} /> Anterior
                      </button>
                      <button
                        type="button"
                        disabled={tenantsPage >= totalTenantsPages}
                        onClick={() => setTenantsPage((p) => Math.min(totalTenantsPages, p + 1))}
                        style={{ ...styles.pageBtn, opacity: tenantsPage >= totalTenantsPages ? 0.4 : 1 }}
                      >
                        Siguiente <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={styles.emptyState}>
                  <Building2 size={36} color="#94a3b8" />
                  <p style={{ marginTop: 12, color: '#64748b' }}>No se encontraron negocios registrados.</p>
                </div>
              )}
            </div>

            <div style={styles.sectionCard}>
              <div style={styles.sectionHeader}>
                <div>
                  <h3 style={styles.sectionTitle}>Últimos Usuarios Registrados</h3>
                  <p style={styles.sectionSubtitle}>Cuentas de administradores y especialistas</p>
                </div>
                <div style={styles.searchBoxSmall}>
                  <Search size={14} color="#94a3b8" />
                  <input
                    type="text"
                    placeholder="Buscar usuario..."
                    value={usuariosSearch}
                    onChange={(e) => {
                      setUsuariosSearch(e.target.value);
                      setUsuariosPage(1);
                    }}
                    style={styles.searchInputSmall}
                  />
                </div>
              </div>

              {paginatedUsuarios.length > 0 ? (
                <div style={styles.tableContainer}>
                  <table style={styles.table}>
                    <thead>
                      <tr style={styles.trHead}>
                        <th style={styles.th}>Usuario</th>
                        <th style={styles.th}>Negocio</th>
                        <th style={styles.th}>Rol</th>
                        <th style={styles.th}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedUsuarios.map((u: any) => (
                        <tr key={u.id} style={styles.tr}>
                          <td style={styles.td}>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{u.nombre_completo}</div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>{u.correo}</div>
                          </td>
                          <td style={styles.td}>{u.tenant_nombre || 'Global'}</td>
                          <td style={styles.td}>
                            <span style={styles.roleTag}>{formatRoleDisplay(u.rol, 'Especialista')}</span>
                          </td>
                          <td style={styles.td}>
                            <span style={styles.activeBadge}>{u.estado || 'ACTIVO'}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Paginador Usuarios */}
                  <div style={styles.paginationBar}>
                    <span style={styles.paginationInfo}>
                      Página {usuariosPage} de {totalUsuariosPages} ({filteredUsuarios.length} usuarios)
                    </span>
                    <div style={styles.paginationBtns}>
                      <button
                        type="button"
                        disabled={usuariosPage <= 1}
                        onClick={() => setUsuariosPage((p) => Math.max(1, p - 1))}
                        style={{ ...styles.pageBtn, opacity: usuariosPage <= 1 ? 0.4 : 1 }}
                      >
                        <ChevronLeft size={16} /> Anterior
                      </button>
                      <button
                        type="button"
                        disabled={usuariosPage >= totalUsuariosPages}
                        onClick={() => setUsuariosPage((p) => Math.min(totalUsuariosPages, p + 1))}
                        style={{ ...styles.pageBtn, opacity: usuariosPage >= totalUsuariosPages ? 0.4 : 1 }}
                      >
                        Siguiente <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={styles.emptyState}>
                  <Users size={36} color="#94a3b8" />
                  <p style={{ marginTop: 12, color: '#64748b' }}>No hay usuarios recientes.</p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ===================================================================== */}
      {/* 2. VISTA BARBERO: MÉTRICAS PERSONALES Y PRIVADAS                       */}
      {/* ===================================================================== */}
      {isBarber && (
        <>
          <div style={styles.personalBannerCard}>
            <div style={styles.personalBannerContent}>
              <div style={styles.googleIconBox}>
                <CalendarCheck size={26} color="#2563eb" />
              </div>
              <div>
                <h3 style={styles.personalBannerTitle}>Sincronización Personal con Google Calendar</h3>
                <p style={styles.personalBannerDesc}>
                  {kpis.googleCalendarConnected
                    ? 'Tu cuenta de Google Calendar está vinculada. Las citas confirmadas se sincronizan automáticamente en tu agenda.'
                    : 'Vincula tu calendario para que cada cliente que confirme un turno se agende automáticamente en tu teléfono y cuenta de Google.'}
                </p>
              </div>
            </div>

            <div style={styles.personalBannerAction}>
              {kpis.googleCalendarConnected ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={styles.connectedBadge}>
                    <CheckCircle2 size={15} /> Conectado
                  </span>
                  <button
                    type="button"
                    onClick={handleConnectGoogleCalendar}
                    style={styles.reconnectBtn}
                  >
                    Reconectar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleConnectGoogleCalendar}
                  style={styles.connectGoogleBtn}
                >
                  <ExternalLink size={16} />
                  Conectar Google Calendar
                </button>
              )}
            </div>
          </div>

          <div style={styles.kpiGrid}>
            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>Mis Ingresos Estimados Hoy</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#f0fdf4', color: '#16a34a' }}>
                  <DollarSign size={20} />
                </div>
              </div>
              <div style={styles.kpiValue}>{formatCurrency(kpis.ingresosEstimadosHoy)}</div>
              <div style={styles.kpiFooter}>
                <span style={{ color: '#16a34a', fontWeight: 600 }}>
                  Calculado solo con tus citas confirmadas
                </span>
              </div>
            </div>

            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>Mis Citas de Hoy</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#eff6ff', color: '#2563eb' }}>
                  <Calendar size={20} />
                </div>
              </div>
              <div style={styles.kpiValue}>{kpis.citasHoy}</div>
              <div style={styles.kpiFooter}>
                <span style={{ color: '#2563eb', fontWeight: 600 }}>
                  {kpis.citasConfirmadas} confirmadas por clientes
                </span>
              </div>
            </div>

            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>Mi Disponibilidad</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#fef3c7', color: '#d97706' }}>
                  <UserCheck size={20} />
                </div>
              </div>
              <div style={{ ...styles.kpiValue, fontSize: '1.45rem', color: '#15803d' }}>
                {kpis.estadoBarbero || 'Activo en Turno'}
              </div>
              <div style={styles.kpiFooter}>
                <Link to="/negocio/bloqueos" style={styles.cardLink}>
                  Gestionar pausas / bloqueos &rarr;
                </Link>
              </div>
            </div>

            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>Acceso a mi Agenda</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#faf5ff', color: '#9333ea' }}>
                  <Clock size={20} />
                </div>
              </div>
              <div style={{ marginTop: 8 }}>
                <Link to="/agenda" style={styles.btnAgendaPrimary}>
                  Ver Mi Agenda de Turnos &rarr;
                </Link>
              </div>
            </div>
          </div>

          <div style={styles.sectionCard}>
            <div style={styles.sectionHeader}>
              <div>
                <h3 style={styles.sectionTitle}>Mis Citas Programadas para Hoy</h3>
                <p style={styles.sectionSubtitle}>Turnos asignados exclusivamente a ti en tiempo real</p>
              </div>
              <div style={styles.searchBoxSmall}>
                <Search size={14} color="#94a3b8" />
                <input
                  type="text"
                  placeholder="Buscar en mis citas..."
                  value={barberSearch}
                  onChange={(e) => {
                    setBarberSearch(e.target.value);
                    setBarberPage(1);
                  }}
                  style={styles.searchInputSmall}
                />
              </div>
            </div>

            {paginatedBarberCitas.length > 0 ? (
              <div style={styles.tableContainer}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.trHead}>
                      <th style={styles.th}>Hora</th>
                      <th style={styles.th}>Cliente</th>
                      <th style={styles.th}>Teléfono</th>
                      <th style={styles.th}>Servicio</th>
                      <th style={styles.th}>Valor</th>
                      <th style={styles.th}>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedBarberCitas.map((cita) => (
                      <tr key={cita.id} style={styles.tr}>
                        <td style={styles.td}>
                          <div style={styles.timeBadge}>
                            <Clock size={14} />
                            {cita.hora_inicio?.slice(0, 5)} - {cita.hora_fin?.slice(0, 5)}
                          </div>
                        </td>
                        <td style={styles.td}>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>
                            {cita.cliente_nombre || 'Cliente sin registrar'}
                          </div>
                        </td>
                        <td style={styles.td}>
                          {cita.cliente_telefono ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                              <a
                                href={`tel:${cita.cliente_telefono}`}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#2563eb', textDecoration: 'none', fontWeight: 500 }}
                              >
                                <Phone size={13} /> {cita.cliente_telefono}
                              </a>
                              <BotonContactar cita={cita} negocioNombre={kpis.nombreTenant} />
                            </div>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>N/A</span>
                          )}
                        </td>
                        <td style={styles.td}>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{cita.servicio_nombre}</div>
                        </td>
                        <td style={styles.td}>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>
                            {formatCurrency(Number((cita as any).precio_servicio || 0))}
                          </div>
                        </td>
                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.statusTag,
                              backgroundColor: cita.estado === 'CONFIRMADA' ? '#dcfce7' : '#fef3c7',
                              color: cita.estado === 'CONFIRMADA' ? '#15803d' : '#b45309',
                              border: `1px solid ${cita.estado === 'CONFIRMADA' ? '#bbf7d0' : '#fde68a'}`,
                            }}
                          >
                            {cita.estado}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Paginador Barbero */}
                <div style={styles.paginationBar}>
                  <span style={styles.paginationInfo}>
                    Página {barberPage} de {totalBarberPages} ({filteredBarberCitas.length} citas hoy)
                  </span>
                  <div style={styles.paginationBtns}>
                    <button
                      type="button"
                      disabled={barberPage <= 1}
                      onClick={() => setBarberPage((p) => Math.max(1, p - 1))}
                      style={{ ...styles.pageBtn, opacity: barberPage <= 1 ? 0.4 : 1 }}
                    >
                      <ChevronLeft size={16} /> Anterior
                    </button>
                    <button
                      type="button"
                      disabled={barberPage >= totalBarberPages}
                      onClick={() => setBarberPage((p) => Math.min(totalBarberPages, p + 1))}
                      style={{ ...styles.pageBtn, opacity: barberPage >= totalBarberPages ? 0.4 : 1 }}
                    >
                      Siguiente <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div style={styles.emptyState}>
                <Calendar size={44} color="#94a3b8" />
                <p style={{ marginTop: 12, fontWeight: 600, color: '#475569', fontSize: 15 }}>
                  No tienes citas programadas para hoy
                </p>
                <p style={{ margin: '4px 0 16px', color: '#64748b', fontSize: 13 }}>
                  Los turnos que reserven tus clientes aparecerán aquí automáticamente.
                </p>
                <Link to="/agenda/nueva" style={styles.emptyActionBtn}>
                  Agendar un Turno Manualmente
                </Link>
              </div>
            )}
          </div>
        </>
      )}

      {/* ===================================================================== */}
      {/* 3. VISTA ADMIN / OWNER: PANEL EQUILIBRADO Y CON PAGINACIÓN            */}
      {/* ===================================================================== */}
      {isAdminOrOwner && (
        <>
          {isOwnerWithoutTenant && (
            <div
              style={{
                backgroundColor: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: '14px',
                padding: '1.5rem 1.75rem',
                marginBottom: '1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '1rem',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.08)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1, minWidth: '260px' }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: '12px',
                    backgroundColor: '#dbeafe',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Building2 size={24} color="#2563eb" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700, color: '#1e3a8a' }}>
                    ¡Bienvenido! Registra tu negocio para activar tu establecimiento
                  </h3>
                  <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.86rem', color: '#1e40af', lineHeight: 1.45 }}>
                    Tu cuenta de Administrador (Owner) aún no tiene un negocio asociado. Haz clic en el botón para crear tu establecimiento y vincularlo automáticamente.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRegisterBarberiaModalOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.75rem 1.35rem',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
                }}
              >
                <PlusCircle size={17} />
                Registrar mi negocio
              </button>

              <RegistrarMiBarberiaModal
                isOpen={isRegisterBarberiaModalOpen}
                onClose={() => setIsRegisterBarberiaModalOpen(false)}
                onSuccess={() => {
                  fetchData();
                }}
              />
            </div>
          )}

          <div style={styles.kpiGrid}>
            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>Citas Totales Hoy</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#eff6ff', color: '#2563eb' }}>
                  <Calendar size={20} />
                </div>
              </div>
              <div style={styles.kpiValue}>{kpis.citasHoy}</div>
              <div style={styles.kpiFooter}>
                <span style={{ color: '#16a34a', fontWeight: 600 }}>
                  {kpis.citasConfirmadas} confirmadas en el negocio
                </span>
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
                <span>Total proyectado de todos los {profPlur.toLowerCase()}</span>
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
                <Link to="/servicios" style={styles.cardLink}>
                  Gestionar catálogo &rarr;
                </Link>
              </div>
            </div>

            <div style={styles.kpiCard}>
              <div style={styles.kpiHeader}>
                <span style={styles.kpiLabel}>{profPlur} en Turno</span>
                <div style={{ ...styles.kpiIconBox, backgroundColor: '#fff7ed', color: '#ea580c' }}>
                  <Users size={20} />
                </div>
              </div>
              <div style={styles.kpiValue}>{kpis.barberosActivos}</div>
              <div style={styles.kpiFooter}>
                <Link to="/negocio/horarios" style={styles.cardLink}>
                  Ver horarios de turnos &rarr;
                </Link>
              </div>
            </div>
          </div>

          <div style={styles.mainGrid}>
            {/* Columna Izquierda: Agenda del Día con Filtros y Paginación */}
            <div style={styles.sectionCard}>
              <div style={styles.sectionHeader}>
                <div>
                  <h3 style={styles.sectionTitle}>Agenda General del Día</h3>
                  <p style={styles.sectionSubtitle}>Turnos y citas programadas en tiempo real</p>
                </div>
                <Link to="/agenda" style={styles.actionBtn}>
                  Ver Agenda Completa <ArrowRight size={15} />
                </Link>
              </div>

              {/* Barra de Filtros y Búsqueda de Citas */}
              <div style={styles.filterToolbar}>
                <div style={styles.searchBox}>
                  <Search size={15} color="#94a3b8" />
                  <input
                    type="text"
                    placeholder={`Buscar por cliente, ${profSing.toLowerCase()} o servicio...`}
                    value={agendaSearch}
                    onChange={(e) => {
                      setAgendaSearch(e.target.value);
                      setAgendaPage(1);
                    }}
                    style={styles.searchInput}
                  />
                </div>

                <div style={styles.filterBtnGroup}>
                  {(['TODOS', 'CONFIRMADA', 'PENDIENTE'] as const).map((est) => (
                    <button
                      key={est}
                      type="button"
                      onClick={() => {
                        setAgendaEstadoFilter(est);
                        setAgendaPage(1);
                      }}
                      style={{
                        ...styles.filterPill,
                        ...(agendaEstadoFilter === est ? styles.filterPillActive : {}),
                      }}
                    >
                      {est === 'TODOS' ? 'Todas' : est === 'CONFIRMADA' ? 'Confirmadas' : 'Pendientes'}
                    </button>
                  ))}
                </div>
              </div>

              {paginatedAgenda.length > 0 ? (
                <div style={styles.tableContainer}>
                  <table style={styles.table}>
                    <thead>
                      <tr style={styles.trHead}>
                        <th style={styles.th}>Hora</th>
                        <th style={styles.th}>Cliente</th>
                        <th style={styles.th}>Servicio</th>
                        <th style={styles.th}>{profSing}</th>
                        <th style={styles.th}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedAgenda.map((cita) => (
                        <tr key={cita.id} style={styles.tr}>
                          <td style={styles.td}>
                            <div style={styles.timeBadge}>
                              <Clock size={13} />
                              {cita.hora_inicio?.slice(0, 5)}
                            </div>
                          </td>
                          <td style={styles.td}>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>
                              {cita.cliente_nombre || 'Cliente sin registrar'}
                            </div>
                            {cita.cliente_telefono && (
                              <div style={styles.clientPhone}>
                                <Phone size={11} />
                                {cita.cliente_telefono}
                              </div>
                            )}
                            <div style={{ marginTop: 6 }}>
                              <BotonContactar cita={cita} negocioNombre={kpis.nombreTenant} />
                            </div>
                          </td>
                          <td style={styles.td}>
                            <div style={{ fontWeight: 500, color: '#0f172a' }}>{cita.servicio_nombre}</div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                              {formatCurrency(Number((cita as any).precio_servicio || 0))}
                            </div>
                          </td>
                          <td style={styles.td}>
                            <span style={styles.barberTag}>
                              {cita.barbero_nombre || 'Asignado'}
                            </span>
                          </td>
                          <td style={styles.td}>
                            <span
                              style={{
                                ...styles.statusTag,
                                backgroundColor: cita.estado === 'CONFIRMADA' ? '#dcfce7' : '#fef3c7',
                                color: cita.estado === 'CONFIRMADA' ? '#15803d' : '#b45309',
                                border: `1px solid ${cita.estado === 'CONFIRMADA' ? '#bbf7d0' : '#fde68a'}`,
                              }}
                            >
                              {cita.estado}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Barra de Paginación de la Agenda */}
                  <div style={styles.paginationBar}>
                    <span style={styles.paginationInfo}>
                      Mostrando {((agendaPage - 1) * agendaPageSize) + 1} - {Math.min(agendaPage * agendaPageSize, filteredAgenda.length)} de {filteredAgenda.length} citas
                    </span>

                    <div style={styles.paginationBtns}>
                      <button
                        type="button"
                        disabled={agendaPage <= 1}
                        onClick={() => setAgendaPage((p) => Math.max(1, p - 1))}
                        style={{ ...styles.pageBtn, opacity: agendaPage <= 1 ? 0.4 : 1 }}
                      >
                        <ChevronLeft size={16} /> Anterior
                      </button>

                      <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', padding: '0 8px' }}>
                        {agendaPage} / {totalAgendaPages}
                      </span>

                      <button
                        type="button"
                        disabled={agendaPage >= totalAgendaPages}
                        onClick={() => setAgendaPage((p) => Math.min(totalAgendaPages, p + 1))}
                        style={{ ...styles.pageBtn, opacity: agendaPage >= totalAgendaPages ? 0.4 : 1 }}
                      >
                        Siguiente <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={styles.emptyState}>
                  <Calendar size={40} color="#94a3b8" />
                  <p style={{ marginTop: '0.75rem', fontWeight: 600, color: '#475569' }}>
                    {agendaSearch || agendaEstadoFilter !== 'TODOS'
                      ? 'No hay citas que coincidan con los filtros aplicados'
                      : 'No hay citas programadas para hoy en la sucursal'}
                  </p>
                  <Link to="/agenda/nueva" style={styles.emptyActionBtn}>
                    Agendar una nueva cita
                  </Link>
                </div>
              )}
            </div>

            {/* Columna Derecha: Barberos en Turno y Servicios Populares */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Tarjeta de Equipo de Barberos con Paginación Compacta */}
              <div style={styles.sectionCard}>
                <div style={styles.sectionHeader}>
                  <div>
                    <h3 style={styles.sectionTitle}>Equipo en Turno</h3>
                    <p style={styles.sectionSubtitle}>
                      {allBarberos.length} profesionales registrados
                    </p>
                  </div>
                  <Link to="/negocio/horarios" style={styles.actionBtn}>
                    Gestionar <ArrowRight size={14} />
                  </Link>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {paginatedBarberos.length > 0 ? (
                    paginatedBarberos.map((b: any) => (
                      <div key={b.id} style={styles.barberItemRow}>
                        <div style={styles.barberAvatar}>
                          {b.nombre_completo?.slice(0, 2).toUpperCase() || 'BA'}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {b.nombre_completo}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {b.correo}
                          </div>
                        </div>
                        <div>
                          {b.google_calendar_connected ? (
                            <span style={styles.badgeCalendarConnected}>G-Cal OK</span>
                          ) : (
                            <span style={styles.badgeCalendarPending}>Sin G-Cal</span>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p style={{ color: '#64748b', fontSize: 13, textAlign: 'center', padding: 12 }}>
                      No hay {profPlur.toLowerCase()} activos configurados.
                    </p>
                  )}
                </div>

                {totalBarberosPages > 1 && (
                  <div style={{ ...styles.paginationBar, marginTop: 12, paddingTop: 10 }}>
                    <span style={styles.paginationInfo}>
                      Pág. {barberosPage} de {totalBarberosPages}
                    </span>
                    <div style={styles.paginationBtns}>
                      <button
                        type="button"
                        disabled={barberosPage <= 1}
                        onClick={() => setBarberosPage((p) => Math.max(1, p - 1))}
                        style={{ ...styles.pageBtnSmall, opacity: barberosPage <= 1 ? 0.4 : 1 }}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={barberosPage >= totalBarberosPages}
                        onClick={() => setBarberosPage((p) => Math.min(totalBarberosPages, p + 1))}
                        style={{ ...styles.pageBtnSmall, opacity: barberosPage >= totalBarberosPages ? 0.4 : 1 }}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Servicios Populares */}
              <div style={styles.sectionCard}>
                <div style={styles.sectionHeader}>
                  <div>
                    <h3 style={styles.sectionTitle}>Servicios Más Populares</h3>
                    <p style={styles.sectionSubtitle}>Top tratamientos del catálogo</p>
                  </div>
                  <Link to="/servicios" style={styles.actionBtn}>
                    Catálogo <ArrowRight size={14} />
                  </Link>
                </div>

                <div style={styles.servicesList}>
                  {resumen?.serviciosPopulares && resumen.serviciosPopulares.length > 0 ? (
                    resumen.serviciosPopulares.slice(0, 4).map((s) => (
                      <div key={s.id} style={styles.serviceItem}>
                        <div style={styles.serviceIcon}>
                          <Scissors size={16} color="#2563eb" />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontWeight: 600, color: '#0f172a', fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {s.nombre}
                            </span>
                            {s.popular && (
                              <span style={styles.popularBadge}>
                                <Sparkles size={10} /> Top
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {s.categoria} &bull; {s.duracion_minutos} min
                          </div>
                        </div>
                        <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem', whiteSpace: 'nowrap' }}>
                          {formatCurrency(Number(s.precio_referencial))}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p style={{ color: '#64748b', textAlign: 'center', padding: '1rem', fontSize: 13 }}>
                      Sin servicios registrados.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '24px',
    maxWidth: '1360px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    backgroundColor: '#f8fafc',
    minHeight: '100%',
    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  statusBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
    paddingBottom: '16px',
    borderBottom: '1px solid #e2e8f0',
  },
  pageTitle: {
    fontSize: '1.55rem',
    fontWeight: 800,
    color: '#0f172a',
    margin: 0,
    letterSpacing: '-0.02em',
  },
  pageSubtitle: {
    fontSize: '0.88rem',
    color: '#64748b',
    marginTop: '4px',
  },
  statusRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  badgeSource: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 12px',
    borderRadius: '9999px',
    fontSize: '0.8rem',
    fontWeight: 600,
  },
  dot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  },
  refreshBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '7px 14px',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    color: '#334155',
    fontWeight: 600,
    fontSize: '0.85rem',
    cursor: 'pointer',
    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    padding: '12px 16px',
    borderRadius: '8px',
    color: '#991b1b',
    fontSize: '0.88rem',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
    gap: '16px',
  },
  kpiCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '18px 20px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
    display: 'flex',
    flexDirection: 'column',
  },
  kpiHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '8px',
  },
  kpiLabel: {
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  kpiIconBox: {
    padding: '7px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: '1.8rem',
    fontWeight: 800,
    color: '#0f172a',
    letterSpacing: '-0.02em',
    marginBottom: '6px',
  },
  kpiFooter: {
    marginTop: 'auto',
    fontSize: '0.78rem',
    color: '#64748b',
  },
  cardLink: {
    color: '#2563eb',
    fontWeight: 600,
    textDecoration: 'none',
    fontSize: '0.85rem',
  },
  personalBannerCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '18px 22px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.03)',
  },
  personalBannerContent: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    maxWidth: '750px',
  },
  googleIconBox: {
    width: '44px',
    height: '44px',
    borderRadius: '10px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  personalBannerTitle: {
    margin: 0,
    fontSize: '1rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  personalBannerDesc: {
    margin: '4px 0 0',
    fontSize: '0.83rem',
    color: '#64748b',
    lineHeight: 1.5,
  },
  personalBannerAction: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  connectGoogleBtn: {
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '9px 16px',
    fontSize: '0.85rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
  },
  connectedBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: '#dcfce7',
    color: '#15803d',
    border: '1px solid #bbf7d0',
    padding: '6px 12px',
    borderRadius: '8px',
    fontSize: '0.82rem',
    fontWeight: 700,
  },
  reconnectBtn: {
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    color: '#475569',
    padding: '5px 10px',
    borderRadius: '6px',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  btnAgendaPrimary: {
    display: 'inline-block',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    padding: '8px 14px',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 700,
    textDecoration: 'none',
  },
  mainGrid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.8fr) minmax(0, 1.1fr)',
    gap: '20px',
    alignItems: 'start',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '20px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
  },
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    flexWrap: 'wrap',
    gap: '10px',
  },
  sectionTitle: {
    fontSize: '1.1rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  sectionSubtitle: {
    fontSize: '0.8rem',
    color: '#64748b',
    marginTop: '2px',
  },
  actionBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '0.82rem',
    color: '#2563eb',
    fontWeight: 600,
    textDecoration: 'none',
  },
  filterToolbar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '14px',
    flexWrap: 'wrap',
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '6px 12px',
    flex: '1 1 240px',
  },
  searchInput: {
    border: 'none',
    outline: 'none',
    backgroundColor: 'transparent',
    fontSize: '0.82rem',
    color: '#0f172a',
    width: '100%',
  },
  searchBoxSmall: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '6px',
    padding: '5px 10px',
    maxWidth: '200px',
  },
  searchInputSmall: {
    border: 'none',
    outline: 'none',
    backgroundColor: 'transparent',
    fontSize: '0.78rem',
    color: '#0f172a',
    width: '100%',
  },
  filterBtnGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  filterPill: {
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    color: '#475569',
    borderRadius: '6px',
    padding: '5px 10px',
    fontSize: '0.78rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  filterPillActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
    color: '#ffffff',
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
    backgroundColor: '#f8fafc',
  },
  th: {
    padding: '10px 10px',
    fontSize: '0.72rem',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '10px 10px',
    fontSize: '0.82rem',
    color: '#334155',
  },
  timeBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#f1f5f9',
    color: '#1e293b',
    padding: '3px 7px',
    borderRadius: '5px',
    fontSize: '0.78rem',
    fontWeight: 600,
  },
  clientPhone: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '0.72rem',
    color: '#64748b',
    marginTop: '2px',
  },
  barberTag: {
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    padding: '3px 7px',
    borderRadius: '5px',
    fontSize: '0.78rem',
    fontWeight: 600,
  },
  statusTag: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '9999px',
    fontSize: '0.72rem',
    fontWeight: 700,
  },
  activeBadge: {
    display: 'inline-block',
    backgroundColor: '#dcfce7',
    color: '#15803d',
    border: '1px solid #bbf7d0',
    padding: '2px 6px',
    borderRadius: '5px',
    fontSize: '0.72rem',
    fontWeight: 700,
  },
  roleTag: {
    display: 'inline-block',
    backgroundColor: '#f1f5f9',
    color: '#334155',
    padding: '2px 6px',
    borderRadius: '5px',
    fontSize: '0.72rem',
    fontWeight: 700,
  },
  slugCode: {
    backgroundColor: '#f1f5f9',
    color: '#2563eb',
    padding: '2px 5px',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontFamily: 'monospace',
  },
  paginationBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: '12px',
    marginTop: '4px',
    borderTop: '1px solid #f1f5f9',
    flexWrap: 'wrap',
    gap: '8px',
  },
  paginationInfo: {
    fontSize: '0.78rem',
    color: '#64748b',
  },
  paginationBtns: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  pageBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    padding: '4px 10px',
    fontSize: '0.78rem',
    fontWeight: 600,
    color: '#334155',
    cursor: 'pointer',
  },
  pageBtnSmall: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    color: '#334155',
    cursor: 'pointer',
    padding: 0,
  },
  emptyState: {
    textAlign: 'center',
    padding: '28px 16px',
  },
  emptyActionBtn: {
    display: 'inline-block',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    padding: '7px 14px',
    borderRadius: '6px',
    fontSize: '0.82rem',
    fontWeight: 600,
    textDecoration: 'none',
  },
  barberItemRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '8px 10px',
    backgroundColor: '#f8fafc',
    borderRadius: '8px',
    border: '1px solid #f1f5f9',
  },
  barberAvatar: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '0.75rem',
    flexShrink: 0,
  },
  badgeCalendarConnected: {
    fontSize: '0.68rem',
    fontWeight: 700,
    backgroundColor: '#dcfce7',
    color: '#15803d',
    padding: '2px 6px',
    borderRadius: '4px',
    border: '1px solid #bbf7d0',
    whiteSpace: 'nowrap',
  },
  badgeCalendarPending: {
    fontSize: '0.68rem',
    fontWeight: 600,
    backgroundColor: '#f1f5f9',
    color: '#94a3b8',
    padding: '2px 6px',
    borderRadius: '4px',
    whiteSpace: 'nowrap',
  },
  servicesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  serviceItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '8px 10px',
    borderRadius: '8px',
    backgroundColor: '#f8fafc',
  },
  serviceIcon: {
    padding: '6px',
    borderRadius: '6px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popularBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2px',
    fontSize: '0.68rem',
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    padding: '1px 5px',
    borderRadius: '4px',
    fontWeight: 700,
  },
};

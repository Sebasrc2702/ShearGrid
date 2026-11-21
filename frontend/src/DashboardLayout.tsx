import React, { useState, useEffect, useMemo } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Scissors, 
  Calendar, 
  Building2, 
  ShieldCheck, 
  Shield,
  Users,
  Clock,
  PauseCircle,
  PlusCircle,
  Settings,
  Menu, 
  X, 
  ChevronRight, 
  CheckCircle2, 
  LogOut,
  DollarSign,
  PieChart,
  GitBranch,
} from 'lucide-react';
import { api } from './services/api';
import { ModuloSistema, OpcionSistema } from './types';
import { useAuth } from './context/AuthContext';
import { getEffectiveRole, isBarberUser, isSuperAdminRole } from './utils/roles';
import { useRubroConfig, formatRoleDisplay } from './utils/rubro';
import { RegistrarMiBarberiaModal } from './components/RegistrarMiBarberiaModal';

export interface DashboardLayoutProps {
  children?: React.ReactNode;
}

// Estructura predeterminada jerárquica
const DEFAULT_MODULOS: ModuloSistema[] = [
  {
    id: 1,
    nombre: 'Administración',
    codigo: 'MOD_ADMIN',
    orden: 1,
    opciones: [
      { id: 1, id_modulo: 1, nombre: 'Negocios Registrados', ruta: '/admin/barberias' },
      { id: 2, id_modulo: 1, nombre: 'Usuarios Globales', ruta: '/admin/usuarios' },
      { id: 3, id_modulo: 1, nombre: 'Roles y Permisos RBAC', ruta: '/admin/roles' },
    ]
  },
  {
    id: 3,
    nombre: 'Catálogo',
    codigo: 'MOD_SERVICIOS',
    orden: 2,
    opciones: [
      { id: 4, id_modulo: 3, nombre: 'Lista de Servicios', ruta: '/servicios' },
      { id: 5, id_modulo: 3, nombre: 'Registrar Servicio', ruta: '/servicios/nuevo' },
      { id: 11, id_modulo: 3, nombre: 'Categorías de Servicios', ruta: '/servicios/categorias' },
    ]
  },
  {
    id: 4,
    nombre: 'Operaciones & Agenda',
    codigo: 'MOD_AGENDA',
    orden: 3,
    opciones: [
      { id: 6, id_modulo: 4, nombre: 'Agenda de Turnos', ruta: '/agenda' },
      { id: 7, id_modulo: 4, nombre: 'Agendar Nueva Cita', ruta: '/agenda/nueva' },
    ]
  },
  {
    id: 5,
    nombre: 'Finanzas & Caja',
    codigo: 'MOD_FINANZAS',
    orden: 4,
    opciones: [
      { id: 12, id_modulo: 5, nombre: 'Flujo de Caja', ruta: '/caja' },
      { id: 14, id_modulo: 5, nombre: 'Reparto por Porcentaje', ruta: '/finanzas/reparto' },
    ]
  },
  {
    id: 2,
    nombre: 'Configuración',
    codigo: 'MOD_NEGOCIO',
    orden: 5,
    opciones: [
      { id: 8, id_modulo: 2, nombre: 'Perfil del negocio', ruta: '/negocio/perfil' },
      { id: 13, id_modulo: 2, nombre: 'Gestión de Personal', ruta: '/negocio/personal' },
      { id: 9, id_modulo: 2, nombre: 'Horarios y Turnos', ruta: '/negocio/horarios' },
      { id: 10, id_modulo: 2, nombre: 'Pausas y Bloqueos de Horario', ruta: '/negocio/bloqueos' },
    ]
  }
];

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modulos, setModulos] = useState<ModuloSistema[]>(DEFAULT_MODULOS);
  const location = useLocation();

  const { 
    currentUser, 
    logout,
    refreshUser,
    isProfileModalOpen, 
    setIsProfileModalOpen 
  } = useAuth();

  const [welcomeToast, setWelcomeToast] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('google_connected') === 'true') {
      setWelcomeToast('¡Tu cuenta fue vinculada con Google Calendar exitosamente!');
      refreshUser();
      window.history.replaceState({}, document.title, window.location.pathname);
      const timer = setTimeout(() => setWelcomeToast(null), 5000);
      return () => clearTimeout(timer);
    }
    const toast = sessionStorage.getItem('sg_welcome_toast');
    if (toast) {
      setWelcomeToast(toast);
      sessionStorage.removeItem('sg_welcome_toast');
      const timer = setTimeout(() => setWelcomeToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, []);

  const fetchModulos = React.useCallback(() => {
    const isSuper = (currentUser?.rol_nombre || currentUser?.rol || '').toUpperCase() === 'SUPERADMIN';
    const rolId = isSuper ? undefined : currentUser?.id_rol;

    api.getModulos(false, rolId)
      .then((res) => {
        if (res.data && res.data.length > 0) {
          const filtered = res.data.map((m) => ({
            ...m,
            opciones: m.opciones.filter((o) => o.activo !== false),
          })).filter((m) => m.opciones.length > 0);
          setModulos(filtered);
        }
      })
      .catch(() => {
        // En caso de desconexión mantiene módulos por defecto
      });
  }, [currentUser?.id_rol, currentUser?.rol_nombre, currentUser?.rol]);

  useEffect(() => {
    fetchModulos();

    const handleModulosUpdated = () => {
      fetchModulos();
    };

    window.addEventListener('sg:modulos-updated', handleModulosUpdated);
    window.addEventListener('sg:permisos-updated', handleModulosUpdated);
    return () => {
      window.removeEventListener('sg:modulos-updated', handleModulosUpdated);
      window.removeEventListener('sg:permisos-updated', handleModulosUpdated);
    };
  }, [fetchModulos]);

  // Cerrar sidebar al cambiar de ruta en móvil
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const getModuloIcon = (codigo: string) => {
    switch (codigo) {
      case 'MOD_ADMIN':
        return ShieldCheck;
      case 'MOD_SERVICIOS':
        return Scissors;
      case 'MOD_AGENDA':
        return Calendar;
      case 'MOD_FINANZAS':
        return DollarSign;
      case 'MOD_NEGOCIO':
        return Settings;
      default:
        return LayoutDashboard;
    }
  };

  const getOpcionIcon = (ruta: string) => {
    if (ruta.includes('franquicia')) return GitBranch;
    if (ruta.includes('barberias')) return Building2;
    if (ruta.includes('usuarios') || ruta.includes('personal')) return Users;
    if (ruta.includes('roles')) return Shield;
    if (ruta.includes('nuevo') || ruta.includes('nueva')) return PlusCircle;
    if (ruta.includes('servicios')) return Scissors;
    if (ruta.includes('agenda')) return Calendar;
    if (ruta.includes('reparto')) return PieChart;
    if (ruta.includes('caja')) return DollarSign;
    if (ruta.includes('bloqueo')) return PauseCircle;
    if (ruta.includes('horarios')) return Clock;
    if (ruta.includes('perfil') || ruta.includes('negocio')) return Building2;
    return LayoutDashboard;
  };

  const isRouteActive = (opcionRuta: string) => {
    const current = location.pathname;
    if (current === opcionRuta) return true;
    if (opcionRuta === '/negocio/franquicia' && current.startsWith('/negocio/franquicia')) return true;
    if (
      opcionRuta === '/servicios' &&
      current.startsWith('/servicios/') &&
      !current.includes('/nuevo') &&
      !current.includes('/categorias')
    )
      return true;
    if (opcionRuta === '/caja' && (current === '/caja' || current === '/caja/flujo')) return true;
    if (
      (opcionRuta === '/finanzas/reparto' || opcionRuta === '/caja/reparto') &&
      (current === '/finanzas/reparto' || current === '/caja/reparto')
    )
      return true;
    return false;
  };

  const isSuperadmin = isSuperAdminRole(currentUser);
  const isBarber = isBarberUser(currentUser);
  const isOwnerOrAdmin = ['OWNER', 'ADMIN'].includes(getEffectiveRole(currentUser));
  const isOwnerWithoutTenant = isOwnerOrAdmin && !currentUser?.tenant_id;
  const [isRegisterBarberiaModalOpen, setIsRegisterBarberiaModalOpen] = useState(false);
  const [isFranquicia, setIsFranquicia] = useState(false);
  const { rubro } = useRubroConfig(currentUser?.tenant_id);

  useEffect(() => {
    if (currentUser?.tenant_id) {
      api.getNegocio()
        .then((res) => {
          if (res.data) {
            setIsFranquicia(Boolean(res.data.es_franquicia || Number(res.data.max_sedes) > 1));
          }
        })
        .catch(() => {});
    }
  }, [currentUser?.tenant_id]);

  // Menú dinámico gobernado por RBAC desde la base de datos y adaptado por rol / onboarding del Owner
  const modulosVisibles: ModuloSistema[] = useMemo(() => {
    const modulosBase = modulos
      .map((m: ModuloSistema) => ({
        ...m,
        opciones: m.opciones
          .map((o: OpcionSistema) => {
            if (o.ruta.includes('/negocio/perfil')) {
              return { ...o, nombre: 'Perfil del negocio' };
            }
            if (o.ruta.includes('/admin/barberias')) {
              return { ...o, nombre: 'Negocios Registrados' };
            }
            if (o.ruta === '/caja') {
              return { ...o, nombre: 'Flujo de Caja' };
            }
            if (o.ruta.includes('/reparto')) {
              return { ...o, nombre: 'Reparto por Porcentaje' };
            }
            return o;
          }),
      }))
      .filter((m: ModuloSistema) => m.opciones.length > 0);

    if (isBarber) {
      return modulosBase
        .filter((m: ModuloSistema) => m.codigo !== 'MOD_ADMIN')
        .map((m: ModuloSistema) => {
          if (m.codigo === 'MOD_NEGOCIO') {
            return {
              ...m,
              nombre: 'Mi Disponibilidad',
              opciones: m.opciones
                .map((o: OpcionSistema) => {
                  if (o.ruta.includes('/horarios')) {
                    return { ...o, nombre: 'Mi Horario y Turnos' };
                  }
                  return o;
                }),
            };
          }
          return m;
        })
        .filter((m: ModuloSistema) => m.opciones.length > 0);
    }

    // Si es OWNER/ADMIN y aún NO tiene negocio registrado, mostrar "Registrar mi negocio" en Configuración.
    // Una vez que registra su negocio (currentUser.tenant_id existe), queda fijo "Perfil del negocio".
    if (isOwnerWithoutTenant) {
      return modulosBase.map((m: ModuloSistema) => {
        if (m.codigo === 'MOD_NEGOCIO') {
          return {
            ...m,
            opciones: m.opciones.map((o: OpcionSistema) => {
              if (o.ruta.includes('/perfil')) {
                return { ...o, nombre: 'Registrar mi negocio' };
              }
              return o;
            }),
          };
        }
        return m;
      });
    }

    // Si el negocio es franquicia (multi-sede) y el usuario no es barbero, inyectar "Administrar Franquicia"
    if (isFranquicia) {
      return modulosBase.map((m: ModuloSistema) => {
        if (m.codigo === 'MOD_NEGOCIO') {
          const yaExiste = m.opciones.some((o) => o.ruta.includes('/franquicia'));
          if (!yaExiste) {
            const perfilIdx = m.opciones.findIndex((o) => o.ruta.includes('/perfil'));
            const opcionFranquicia: OpcionSistema = {
              id: 99,
              id_modulo: m.id,
              nombre: 'Administrar Franquicia',
              ruta: '/negocio/franquicia',
            };
            const newOps = [...m.opciones];
            if (perfilIdx >= 0) {
              newOps.splice(perfilIdx + 1, 0, opcionFranquicia);
            } else {
              newOps.unshift(opcionFranquicia);
            }
            return { ...m, opciones: newOps };
          }
        }
        return m;
      });
    }

    return modulosBase;
  }, [modulos, isBarber, isOwnerWithoutTenant, isFranquicia]);

  const allowedRoutes = modulosVisibles.flatMap((m: ModuloSistema) => m.opciones.map((o: OpcionSistema) => o.ruta));
  
  const isCurrentRouteAllowed =
    isSuperadmin ||
    location.pathname === '/dashboard' ||
    location.pathname === '/' ||
    location.pathname === '/mi-horario' ||
    location.pathname === '/franquicia' ||
    location.pathname.startsWith('/negocio/franquicia') ||
    (!isBarber && location.pathname === '/negocio/personal') ||
    allowedRoutes.some((r: string) => isRouteActive(r));

  const activeOption = modulosVisibles
    .flatMap((m: ModuloSistema) => m.opciones)
    .find((o: OpcionSistema) => isRouteActive(o.ruta)) || modulosVisibles[0]?.opciones[0];

  const activeModule = modulosVisibles.find((m: ModuloSistema) =>
    m.opciones.some((o: OpcionSistema) => o.id === activeOption?.id)
  ) || modulosVisibles[0];

  const userInitials = currentUser?.nombre
    ? currentUser.nombre
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'SG';

  const displayRoleLabel = formatRoleDisplay(
    currentUser?.rol_nombre || currentUser?.rol,
    rubro.profesionalSingular
  );

  return (
    <div className="layout-container">
      {/* Barra lateral / Aside */}
      <aside className={`layout-sidebar ${sidebarOpen ? 'open' : ''}`}>
        {/* Cabecera del Sidebar */}
        <div style={styles.asideHeader}>
          <div style={styles.logoBadge} aria-label="ShearGrid">
            <span style={{ color: '#ffffff', fontWeight: 800, fontSize: '0.92rem', letterSpacing: '-0.03em' }}>
              SG
            </span>
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={styles.brandTitle}>ShearGrid</h2>
            <span style={styles.brandSubtitle}>
              {currentUser?.tenant_id ? `${rubro.negocioSingular} Operativo` : 'Plataforma Global'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            style={styles.closeMobileSidebarBtn}
            aria-label="Cerrar menú"
          >
            <X size={18} />
          </button>
        </div>

        {/* Enlace rápido al Panel General */}
        <div style={{ padding: '0.75rem 1rem 0 1rem' }}>
          <NavLink
            to="/dashboard"
            end={true}
            onClick={() => setSidebarOpen(false)}
            style={() => ({
              ...styles.optionLink,
              ...(location.pathname === '/dashboard' || location.pathname === '/' ? styles.optionLinkActive : {}),
            })}
          >
            <LayoutDashboard size={16} style={{ minWidth: '16px' }} />
            <span style={styles.optionLabel}>Panel General</span>
          </NavLink>

          {/* Opción de Onboarding Único para Owner sin negocio asociado */}
          {isOwnerWithoutTenant && (
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                setIsRegisterBarberiaModalOpen(true);
              }}
              style={{
                width: '100%',
                marginTop: '0.6rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.65rem 0.9rem',
                borderRadius: '10px',
                border: '1px solid rgba(59, 130, 246, 0.5)',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#ffffff',
                fontSize: '0.84rem',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.35)',
                textAlign: 'left',
              }}
            >
              <PlusCircle size={16} style={{ minWidth: '16px' }} />
              <span style={{ flex: 1 }}>Registrar mi negocio</span>
            </button>
          )}

          {/* Acceso dedicado para Franquicia Multi-Sede */}
          {!isOwnerWithoutTenant && isFranquicia && !isBarber && (
            <NavLink
              to="/negocio/franquicia"
              onClick={() => setSidebarOpen(false)}
              style={() => ({
                width: '100%',
                marginTop: '0.6rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.6rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid rgba(59, 130, 246, 0.35)',
                background: location.pathname.startsWith('/negocio/franquicia')
                  ? 'rgba(37, 99, 235, 0.25)'
                  : 'rgba(30, 41, 59, 0.65)',
                color: location.pathname.startsWith('/negocio/franquicia') ? '#93c5fd' : '#e2e8f0',
                fontSize: '0.82rem',
                fontWeight: 600,
                textDecoration: 'none',
                boxSizing: 'border-box',
                transition: 'all 0.15s ease',
              })}
            >
              <GitBranch size={15} color="#60a5fa" style={{ minWidth: '15px' }} />
              <span style={{ flex: 1 }}>Administrar Franquicia</span>
              <span
                style={{
                  fontSize: '0.68rem',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  padding: '2px 6px',
                  borderRadius: '10px',
                  fontWeight: 700,
                }}
              >
                Multi-Sede
              </span>
            </NavLink>
          )}
        </div>

        {/* Navegación Jerárquica por Módulos y Sub-opciones */}
        <nav style={styles.navContainer}>
          <div style={styles.modulesScroll}>
            {modulosVisibles.map((modulo) => {
              const ModIcon = getModuloIcon(modulo.codigo);
              const isModuleActive = modulo.id === activeModule?.id;

              return (
                <div key={modulo.id} style={styles.moduleSection}>
                  <div style={{
                    ...styles.moduleHeader,
                    color: isModuleActive ? '#93c5fd' : '#94a3b8',
                  }}>
                    <ModIcon size={15} />
                    <span style={styles.moduleName}>{modulo.nombre}</span>
                  </div>

                  <ul style={styles.optionsList}>
                    {modulo.opciones.map((opcion) => {
                      const OpIcon = getOpcionIcon(opcion.ruta);
                      const isOptionActive = isRouteActive(opcion.ruta);
                      const isOnboardingPerfilOption =
                        isOwnerWithoutTenant && opcion.ruta.includes('/negocio/perfil');

                      return (
                        <li key={opcion.id} style={styles.optionItem}>
                          <NavLink
                            to={opcion.ruta}
                            end={true}
                            onClick={() => {
                              setSidebarOpen(false);
                              if (isOnboardingPerfilOption) {
                                setIsRegisterBarberiaModalOpen(true);
                              }
                            }}
                            style={() => ({
                              ...styles.optionLink,
                              ...(isOptionActive ? styles.optionLinkActive : {}),
                            })}
                          >
                            <OpIcon size={16} style={{ minWidth: '16px' }} />
                            <span style={styles.optionLabel}>{opcion.nombre}</span>
                            {isOptionActive && <ChevronRight size={14} style={{ marginLeft: 'auto' }} />}
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </nav>

        {/* Sección de Usuario Logueado */}
        <div style={styles.userSectionSidebar}>
          <div 
            style={styles.userProfileCard}
            onClick={() => setIsProfileModalOpen(true)}
            role="button"
            tabIndex={0}
            title="Haz clic para ver tu perfil"
          >
            <div style={styles.userAvatar}>
              {userInitials}
              <div style={styles.userOnlineIndicator} />
            </div>

            <div style={styles.userInfoSidebar}>
              <div style={styles.userNameSidebar}>{currentUser?.nombre || 'Usuario'}</div>
              <div style={styles.userRoleSidebar}>{displayRoleLabel}</div>
            </div>

            <ChevronRight size={16} color="#94a3b8" />
          </div>
        </div>
      </aside>

      {/* Backdrop overlay para pantallas móviles */}
      {sidebarOpen && (
        <div
          className="layout-backdrop"
          onClick={() => setSidebarOpen(false)}
          role="presentation"
        />
      )}

      {/* Contenedor principal derecho (Header + Main) */}
      <div className="layout-content-area">
        <header style={styles.header} className="header-container">
          <div style={styles.headerLeft}>
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="mobile-menu-btn"
              aria-label="Abrir menú de navegación"
            >
              <Menu size={20} />
            </button>

            <div style={styles.breadcrumb} className="breadcrumb-text">
              <span style={styles.breadcrumbModule}>
                {activeModule?.nombre || 'ShearGrid'}
              </span>
              <span style={styles.breadcrumbSeparator}>/</span>
              <span style={styles.breadcrumbOption}>
                {location.pathname === '/dashboard' || location.pathname === '/' ? 'Panel General' : (activeOption?.nombre || 'Vista')}
              </span>
            </div>
          </div>

          <div style={styles.headerRight}>
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              style={styles.userHeaderBtn}
              className="user-profile-header-btn"
              title="Ver datos de usuario logueado"
            >
              <div style={styles.userAvatarSmall}>{userInitials}</div>
              <span style={styles.userHeaderName} className="user-header-name">
                {currentUser?.nombre ? currentUser.nombre.split(' ')[0] : 'Usuario'}
              </span>
              <span style={styles.userBadge} className="user-header-badge">
                {displayRoleLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={logout}
              style={{
                ...styles.userHeaderBtn,
                backgroundColor: '#fef2f2',
                borderColor: '#fecaca',
                color: '#dc2626',
              }}
              title="Cerrar sesión"
            >
              <LogOut size={15} color="#dc2626" />
              <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Salir</span>
            </button>
          </div>
        </header>

        {/* Notificación Flotante de Bienvenida */}
        {welcomeToast && (
          <div style={styles.welcomeToast} className="fade-in">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div style={styles.welcomeIconCircle}>
                <CheckCircle2 size={18} color="#16a34a" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#166534' }}>¡Sesión Iniciada!</div>
                <div style={{ fontSize: '0.78rem', color: '#15803d' }}>{welcomeToast}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWelcomeToast(null)}
              style={styles.closeToastBtn}
              aria-label="Cerrar notificación"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Contenido principal con renderizado en el layout sin popups */}
        <main style={styles.main} className="main-content">
          {isCurrentRouteAllowed ? (
            children || <Outlet />
          ) : (
            <div style={styles.accessDeniedCard}>
              <div style={styles.deniedIconBox}>
                <ShieldCheck size={34} />
              </div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
                Opción Bloqueada por Permisos
              </h2>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '440px', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                Tu rol actual (<strong>{displayRoleLabel}</strong>) no cuenta con autorización para acceder a esta sección.
              </p>
              <NavLink to="/dashboard" style={styles.returnBtn}>
                Volver al Panel General
              </NavLink>
            </div>
          )}
        </main>
      </div>

      {/* MODAL: Mi Perfil */}
      {isProfileModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={styles.modalAvatarLarge}>{userInitials}</div>
                <div>
                  <h3 style={styles.modalTitle}>{currentUser?.nombre || 'Usuario'}</h3>
                  <span style={styles.modalEmail}>{currentUser?.email || ''}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                style={styles.closeBtn}
              >
                <X size={20} />
              </button>
            </div>

            <div style={styles.modalBody}>
              <div style={styles.infoRow}>
                <span style={styles.infoLabel}>Nombre Completo:</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{currentUser?.nombre}</span>
              </div>
              <div style={styles.infoRow}>
                <span style={styles.infoLabel}>Correo:</span>
                <span style={{ color: '#475569' }}>{currentUser?.email}</span>
              </div>
              <div style={styles.infoRow}>
                <span style={styles.infoLabel}>Rol Asignado:</span>
                <span style={styles.roleTag}>{displayRoleLabel}</span>
              </div>
              <div style={styles.infoRow}>
                <span style={styles.infoLabel}>Negocio Asociado:</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b', wordBreak: 'break-all' }}>
                  {currentUser?.tenant_id || 'Sucursal Principal'}
                </span>
              </div>
              <div style={{ ...styles.infoRow, borderBottom: 'none' }}>
                <span style={styles.infoLabel}>Estado Cuenta:</span>
                <span style={{ color: '#16a34a', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <CheckCircle2 size={14} /> Cuenta Activa
                </span>
              </div>
            </div>

            <div style={{ ...styles.modalFooter, display: 'flex', justifyContent: 'space-between' }}>
              <button
                type="button"
                onClick={() => {
                  setIsProfileModalOpen(false);
                  logout();
                }}
                style={styles.logoutModalBtn}
              >
                <LogOut size={16} />
                <span>Cerrar Sesión</span>
              </button>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                style={styles.closeModalBtn}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Autoregistro único de negocio para Owner sin tenant */}
      {isOwnerWithoutTenant && (
        <RegistrarMiBarberiaModal
          isOpen={isRegisterBarberiaModalOpen}
          onClose={() => setIsRegisterBarberiaModalOpen(false)}
          onSuccess={(createdTenant) => {
            setWelcomeToast(
              `¡Tu negocio "${createdTenant.nombre_comercial}" ha sido creado y activado! Ya puedes administrarlo desde Perfil del negocio.`
            );
          }}
        />
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  asideHeader: {
    padding: '1.25rem 1.5rem',
    borderBottom: '1px solid #1e293b',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  logoBadge: {
    backgroundColor: '#0f172a',
    border: '1px solid #334155',
    color: '#ffffff',
    borderRadius: '10px',
    width: '38px',
    height: '38px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
  },
  brandTitle: {
    fontSize: '1.15rem',
    fontWeight: 700,
    margin: 0,
    color: '#ffffff',
  },
  brandSubtitle: {
    fontSize: '0.72rem',
    color: '#94a3b8',
  },
  closeMobileSidebarBtn: {
    display: 'none',
    background: 'transparent',
    border: 'none',
    color: '#94a3b8',
    cursor: 'pointer',
  },
  dbStatusBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.65rem 1.25rem',
    backgroundColor: '#0f172a',
    borderBottom: '1px solid #1e293b',
  },
  dbStatusDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    backgroundColor: '#22c55e',
  },
  dbStatusText: {
    fontSize: '0.75rem',
    color: '#94a3b8',
    fontWeight: 500,
  },
  navContainer: {
    flex: 1,
    overflowY: 'auto',
    padding: '1rem 0',
  },
  modulesScroll: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
  },
  moduleSection: {
    padding: '0 1rem',
  },
  moduleHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.75rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '0.45rem',
    padding: '0 0.5rem',
  },
  moduleName: {
    flex: 1,
  },
  optionsList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.2rem',
  },
  optionItem: {
    width: '100%',
  },
  optionLink: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
    padding: '0.55rem 0.85rem',
    borderRadius: '8px',
    color: '#cbd5e1',
    textDecoration: 'none',
    fontSize: '0.85rem',
    fontWeight: 500,
    transition: 'all 0.15s ease',
  },
  optionLinkActive: {
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontWeight: 600,
  },
  optionLabel: {
    flex: 1,
  },
  userSectionSidebar: {
    padding: '1rem',
    borderTop: '1px solid #1e293b',
  },
  userProfileCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.5rem',
    borderRadius: '8px',
    backgroundColor: '#0f172a',
    cursor: 'pointer',
    border: '1px solid #1e293b',
  },
  userAvatar: {
    width: '34px',
    height: '34px',
    borderRadius: '50%',
    backgroundColor: '#3b82f6',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '0.8rem',
    position: 'relative',
  },
  userOnlineIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: '9px',
    height: '9px',
    borderRadius: '50%',
    backgroundColor: '#22c55e',
    border: '2px solid #0f172a',
  },
  userInfoSidebar: {
    flex: 1,
    overflow: 'hidden',
  },
  userNameSidebar: {
    fontSize: '0.82rem',
    fontWeight: 600,
    color: '#ffffff',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    overflow: 'hidden',
  },
  userRoleSidebar: {
    fontSize: '0.72rem',
    color: '#94a3b8',
  },
  asideFooter: {
    padding: '0.75rem 1rem',
    borderTop: '1px solid #1e293b',
    textAlign: 'center',
  },
  asideFooterText: {
    fontSize: '0.7rem',
    color: '#64748b',
    margin: 0,
  },
  header: {
    height: '64px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 1.5rem',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  breadcrumb: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '0.85rem',
  },
  breadcrumbModule: {
    color: '#64748b',
    fontWeight: 500,
  },
  breadcrumbSeparator: {
    color: '#cbd5e1',
  },
  breadcrumbOption: {
    color: '#0f172a',
    fontWeight: 600,
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  userHeaderBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '0.35rem 0.65rem',
    cursor: 'pointer',
  },
  userAvatarSmall: {
    width: '26px',
    height: '26px',
    borderRadius: '50%',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  userHeaderName: {
    fontSize: '0.82rem',
    fontWeight: 600,
    color: '#334155',
  },
  userBadge: {
    backgroundColor: '#e2e8f0',
    color: '#475569',
    fontSize: '0.7rem',
    fontWeight: 700,
    padding: '0.15rem 0.45rem',
    borderRadius: '4px',
  },
  welcomeToast: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f0fdf4',
    borderBottom: '1px solid #bbf7d0',
    padding: '0.65rem 1.5rem',
  },
  welcomeIconCircle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeToastBtn: {
    background: 'transparent',
    border: 'none',
    color: '#16a34a',
    cursor: 'pointer',
  },
  main: {
    flex: 1,
    padding: '1.5rem',
    backgroundColor: '#f8fafc',
    overflowY: 'auto',
  },
  accessDeniedCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '3.5rem 1.5rem',
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    border: '1px solid #fee2e2',
    textAlign: 'center',
    margin: '2rem auto',
    maxWidth: '540px',
  },
  deniedIconBox: {
    width: '60px',
    height: '60px',
    borderRadius: '50%',
    backgroundColor: '#fef2f2',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '1rem',
    color: '#dc2626',
  },
  returnBtn: {
    padding: '0.65rem 1.3rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    borderRadius: '8px',
    fontWeight: 600,
    textDecoration: 'none',
    fontSize: '0.85rem',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    backdropFilter: 'blur(3px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '1rem',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '480px',
    overflow: 'hidden',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1.25rem 1.5rem',
    borderBottom: '1px solid #e2e8f0',
  },
  modalAvatarLarge: {
    width: '46px',
    height: '46px',
    borderRadius: '50%',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.1rem',
    fontWeight: 700,
  },
  modalTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  modalEmail: {
    fontSize: '0.8rem',
    color: '#64748b',
  },
  closeBtn: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
  },
  modalBody: {
    padding: '1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.85rem',
  },
  infoRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: '0.5rem',
    borderBottom: '1px solid #f1f5f9',
    fontSize: '0.85rem',
  },
  infoLabel: {
    color: '#64748b',
    fontWeight: 500,
  },
  roleTag: {
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    padding: '0.2rem 0.55rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  modalFooter: {
    padding: '1rem 1.5rem',
    borderTop: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
  },
  logoutModalBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    border: '1px solid #fecaca',
    padding: '0.55rem 1rem',
    borderRadius: '6px',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  closeModalBtn: {
    padding: '0.55rem 1.15rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

export default DashboardLayout;

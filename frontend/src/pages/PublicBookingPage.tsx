import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import { Tenant, Servicio, Usuario, Sede } from '../types';
import { useRubroConfig } from '../utils/rubro';
import {
  MapPin,
  Phone,
  Clock,
  CalendarPlus,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  Search,
  Building2,
} from 'lucide-react';

const DEFAULT_BANNER_URL =
  'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1920&q=80';

export const PublicBookingPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const { rubro } = useRubroConfig(tenant?.id, tenant);
  const profSing = rubro.profesionalSingular || 'Especialista';
  const profPlur = rubro.profesionalPlural || 'Especialistas';
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [selectedCategoria, setSelectedCategoria] = useState<string>('TODOS');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setErrorMsg(null);

    api
      .getPublicBarberia(slug)
      .then((data) => {
        setTenant(data.tenant);
        setServicios(data.servicios || []);
        setBarberos(data.barberos || []);
        setSedes((data.sedes || []).filter((s) => s.estado === 'ACTIVO'));
      })
      .catch((err) => {
        setErrorMsg(err.message || 'No fue posible cargar el catálogo del negocio.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [slug]);

  const formatPrecioCOP = (precio: number | string) => {
    const formatted = new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(Number(precio) || 0);
    return `${formatted} COP`;
  };

  const getTenantInitials = (name?: string) => {
    if (!name) return 'SG';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
  };

  const handleSelectServiceToBook = (servicio: Servicio) => {
    if (!slug) return;
    navigate(`/${slug}/reservar`, {
      state: {
        servicioId: String(servicio.id),
        servicioNombre: servicio.nombre,
        servicio,
      },
    });
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <Loader2 size={44} className="spinning" color="#3b82f6" />
        <p style={{ marginTop: 16, color: '#94a3b8', fontSize: 15 }}>
          Cargando catálogo del establecimiento...
        </p>
      </div>
    );
  }

  if (errorMsg && !tenant) {
    return (
      <div style={styles.errorFullContainer}>
        <div style={styles.errorCard}>
          <AlertCircle size={48} color="#ef4444" style={{ margin: '0 auto 16px' }} />
          <h2 style={{ color: '#ffffff', fontSize: 22, marginBottom: 8 }}>
            Establecimiento no disponible
          </h2>
          <p style={{ color: '#94a3b8', fontSize: 14, marginBottom: 24 }}>{errorMsg}</p>
          <Link to="/login" style={styles.btnSecondary}>
            Ir a inicio de sesión
          </Link>
        </div>
      </div>
    );
  }

  const bannerBg = tenant?.banner_url || DEFAULT_BANNER_URL;
  const categoriasUnicas = [
    'TODOS',
    ...Array.from(
      new Set(servicios.map((s) => s.categoria).filter((c): c is string => Boolean(c)))
    ),
  ];

  const serviciosFiltrados = servicios.filter((s) => {
    const matchesCat = selectedCategoria === 'TODOS' || s.categoria === selectedCategoria;
    const matchesSearch =
      !searchQuery.trim() ||
      s.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.descripcion && s.descripcion.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.categoria && s.categoria.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  return (
    <div style={styles.page}>
      {/* ==================================================== */}
      {/* 1. CABECERA HERO LIMPIA Y CON GRAN VISIBILIDAD       */}
      {/* ==================================================== */}
      <header
        style={{
          ...styles.heroBanner,
          backgroundImage: `url("${bannerBg}")`,
        }}
      >
        <div style={styles.heroOverlay}>
          <div style={styles.heroContainer}>
            <div style={styles.brandIdentityRow}>
              <div style={styles.logoWrapper}>
                {tenant?.logo_url ? (
                  <img
                    src={tenant.logo_url}
                    alt={tenant.nombre_comercial}
                    style={styles.logoImage}
                  />
                ) : (
                  <div style={styles.logoFallback}>
                    <span style={styles.logoInitials}>
                      {getTenantInitials(tenant?.nombre_comercial)}
                    </span>
                  </div>
                )}
              </div>

              <div style={styles.brandTextCol}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h1 style={styles.barberiaTitle}>{tenant?.nombre_comercial}</h1>
                  <span style={styles.barberiaBadge}>{rubro.badgePublico}</span>
                </div>

                <div style={styles.subtleMetaBar}>
                  {sedes.length > 1 ? (
                    <span style={styles.subtleMetaItem} title={`Sedes: ${sedes.map((s) => s.nombre).join(', ')}`}>
                      <MapPin size={15} color="#93c5fd" />
                      <span>{sedes.length} Sedes disponibles ({sedes.map((s) => s.nombre).join(', ')})</span>
                    </span>
                  ) : tenant?.direccion ? (
                    <span style={styles.subtleMetaItem}>
                      <MapPin size={15} color="#93c5fd" />
                      <span>{tenant.direccion}</span>
                    </span>
                  ) : null}
                  {tenant?.telefono && (
                    <a href={`tel:${tenant.telefono}`} style={styles.subtleMetaItem}>
                      <Phone size={15} color="#86efac" />
                      <span>{tenant.telefono}</span>
                    </a>
                  )}
                  <span style={styles.subtleMetaItem}>
                    <Clock size={15} color="#fde047" />
                    <span>Abierto hoy &bull; Cita previa</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ==================================================== */}
      {/* 2. CUERPO PRINCIPAL                                  */}
      {/* ==================================================== */}
      <main style={styles.mainContainer}>
        {/* ==================================================== */}
        {/* VISTA INICIAL: ELIGE UNA SEDE (MULTI-SUCURSAL)       */}
        {/* ==================================================== */}
        {sedes.length > 1 && (
          <section
            style={{
              marginBottom: '2.5rem',
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '1.75rem',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
            }}
          >
            <div style={{ marginBottom: '1.5rem' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.3rem 0.75rem',
                  borderRadius: '20px',
                  backgroundColor: '#eff6ff',
                  color: '#2563eb',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  marginBottom: '0.5rem',
                }}
              >
                <Building2 size={15} />
                <span>Nuestras Sucursales ({sedes.length} disponibles)</span>
              </div>
              <h2 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', margin: '0.25rem 0' }}>
                Elige una sede para tu cita
              </h2>
              <p style={{ fontSize: '0.92rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                Selecciona la sucursal más conveniente para consultar los especialistas y horarios disponibles en ese local.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '1.25rem',
              }}
            >
              {sedes.map((s) => (
                <div
                  key={s.id}
                  style={{
                    borderRadius: '14px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
                    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-3px)';
                    e.currentTarget.style.boxShadow = '0 10px 20px -3px rgba(0,0,0,0.08)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 2px 5px rgba(0,0,0,0.04)';
                  }}
                >
                  <div>
                    {/* Foto del local */}
                    <div
                      style={{
                        position: 'relative',
                        height: 165,
                        backgroundColor: '#f1f5f9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {s.imagen_url ? (
                        <img
                          src={s.imagen_url}
                          alt={s.nombre}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: '#94a3b8' }}>
                          <Building2 size={36} color="#94a3b8" />
                          <span style={{ fontSize: '0.78rem' }}>Instalaciones {tenant?.nombre_comercial}</span>
                        </div>
                      )}

                      {/* Badges superiores */}
                      <div
                        style={{
                          position: 'absolute',
                          top: 10,
                          left: 10,
                          right: 10,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        {s.es_principal ? (
                          <span
                            style={{
                              backgroundColor: 'rgba(245, 158, 11, 0.95)',
                              color: '#ffffff',
                              padding: '3px 10px',
                              borderRadius: '12px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              backdropFilter: 'blur(4px)',
                            }}
                          >
                            ⭐ Sede Principal
                          </span>
                        ) : <span />}

                        {s.ciudad && (
                          <span
                            style={{
                              backgroundColor: 'rgba(15, 23, 42, 0.82)',
                              color: '#ffffff',
                              padding: '3px 10px',
                              borderRadius: '12px',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              backdropFilter: 'blur(4px)',
                            }}
                          >
                            📍 {s.ciudad}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Información del local */}
                    <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                        {s.nombre}
                      </h3>

                      {s.descripcion && (
                        <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b', lineHeight: 1.45 }}>
                          {s.descripcion}
                        </p>
                      )}

                      {s.direccion && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', color: '#475569', marginTop: '0.2rem' }}>
                          <MapPin size={15} color="#2563eb" style={{ flexShrink: 0 }} />
                          <span>{s.direccion}</span>
                        </div>
                      )}

                      {s.telefono && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', color: '#475569' }}>
                          <Phone size={15} color="#16a34a" style={{ flexShrink: 0 }} />
                          <a href={`tel:${s.telefono}`} style={{ color: '#475569', textDecoration: 'none' }}>
                            {s.telefono}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Botón Reservar en esta sede */}
                  <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid #f1f5f9', backgroundColor: '#f8fafc' }}>
                    <button
                      type="button"
                      onClick={() => {
                        navigate(`/${slug}/reservar`, {
                          state: {
                            sedeId: s.id,
                            sede: s,
                          },
                        });
                      }}
                      style={{
                        width: '100%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        padding: '0.7rem 1.2rem',
                        borderRadius: '10px',
                        border: 'none',
                        backgroundColor: '#2563eb',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.92rem',
                        cursor: 'pointer',
                        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)',
                        transition: 'all 0.15s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#1d4ed8';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#2563eb';
                      }}
                    >
                      <CalendarPlus size={17} />
                      <span>Reservar en esta Sede</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PRESENTACIÓN TIPOGRÁFICA FLUIDA E INTEGRADA (SIN BORDES DE TARJETA) */}
        <section style={styles.openPresentationSection}>
          <div style={styles.openPresentationRow}>
            <div style={styles.openAboutBlock}>
              <span style={styles.openSectionBadge}>Atención Profesional &bull; ShearGrid</span>
              <h2 style={styles.openAboutHeading}>Sobre {tenant?.nombre_comercial}</h2>
              <p style={styles.openAboutParagraph}>
                {tenant?.descripcion && tenant.descripcion.trim().length > 0
                  ? tenant.descripcion
                  : `Brindamos servicios de alta calidad y atención personalizada. ¡Tu bienestar, imagen y confort son nuestra prioridad!`}
              </p>
            </div>

            <div style={styles.openMetricsList}>
              <div style={styles.openMetricItem}>
                <span style={styles.checkIconEmerald}>✓</span>
                <span>
                  <strong style={{ color: '#0f172a' }}>Reserva 100% Confirmada</strong>
                </span>
              </div>
              <div style={styles.openMetricItem}>
                <span style={styles.checkIconBlue}>✓</span>
                <span>
                  <strong style={{ color: '#0f172a' }}>
                    {barberos.length} {barberos.length === 1 ? `${profSing} Profesional` : `${profPlur} Profesionales`}
                  </strong>
                </span>
              </div>
              {servicios.length > 0 && (
                <button
                  type="button"
                  onClick={() => navigate(`/${slug}/reservar`)}
                  style={styles.btnQuickWizardCta}
                >
                  <CalendarPlus size={17} />
                  <span>Agendar Cita Rápida (Paso a Paso)</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* SECCIÓN DE CATÁLOGO GENERAL DE SERVICIOS */}
        <section style={styles.catalogSection}>
          <div style={styles.catalogHeaderCol}>
            <h2 style={styles.sectionTitle}>Servicios</h2>

            {/* BARRA DE BÚSQUEDA */}
            <div style={styles.searchBarWrapper}>
              <Search size={18} color="#94a3b8" style={styles.searchIcon} />
              <input
                type="text"
                placeholder="Buscar servicios..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={styles.searchInput}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={styles.searchClearBtn}
                >
                  &times;
                </button>
              )}
            </div>

            {/* FILTRO DE CATEGORÍAS */}
            {categoriasUnicas.length > 1 && (
              <div style={styles.categoryFilterBar}>
                {categoriasUnicas.map((cat) => {
                  const active = selectedCategoria === cat;
                  const count =
                    cat === 'TODOS'
                      ? servicios.length
                      : servicios.filter((s) => s.categoria === cat).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategoria(cat)}
                      style={{
                        ...styles.categoryFilterBtn,
                        ...(active ? styles.categoryFilterBtnActive : {}),
                      }}
                    >
                      <span>{cat === 'TODOS' ? 'Todos los servicios' : cat}</span>
                      <span
                        style={{
                          ...styles.categoryCountBadge,
                          ...(active ? styles.categoryCountBadgeActive : {}),
                        }}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* GRILLA DE SERVICIOS */}
          {serviciosFiltrados.length === 0 ? (
            <div style={styles.emptyCatalogBox}>
              <AlertCircle size={32} color="#94a3b8" style={{ marginBottom: 10 }} />
              <p style={{ color: '#64748b', margin: 0, fontSize: 15, fontWeight: 500 }}>
                {searchQuery
                  ? `No se encontraron servicios que coincidan con "${searchQuery}".`
                  : 'No hay servicios registrados en esta categoría actualmente.'}
              </p>
            </div>
          ) : (
            <div style={styles.catalogGrid}>
              {serviciosFiltrados.map((srv) => {
                const precioNum = (srv as any).precio ?? srv.precio_referencial;
                return (
                  <article key={srv.id} style={styles.serviceCard}>
                    <div style={styles.mediaWrapper}>
                      {srv.imagen_url ? (
                        <img
                          src={srv.imagen_url}
                          alt={srv.nombre}
                          style={styles.serviceImage}
                          loading="lazy"
                        />
                      ) : (
                        <div style={styles.imageFallback}>
                          <div style={styles.fallbackIconRing}>
                            <ImageIcon size={24} color="#3b82f6" />
                          </div>
                          <span style={styles.fallbackCaption}>
                            {srv.categoria || 'ShearGrid'}
                          </span>
                        </div>
                      )}

                      <div style={styles.mediaTopBadges}>
                        {srv.categoria && (
                          <span style={styles.categoryPill}>{srv.categoria}</span>
                        )}
                        {srv.popular && (
                          <span style={styles.popularPill}>Popular</span>
                        )}
                      </div>
                    </div>

                    <div style={styles.cardBody}>
                      <div style={styles.cardHeaderInfo}>
                        <h3 style={styles.serviceName}>{srv.nombre}</h3>
                        <div style={styles.priceHighlight}>
                          {formatPrecioCOP(precioNum)}
                        </div>
                      </div>

                      <p style={styles.serviceDesc}>
                        {srv.descripcion ||
                          'Atención personalizada con especialistas calificados y resultados de primera calidad.'}
                      </p>

                      <div style={styles.metaPriceRow}>
                        <div style={styles.durationBadge}>
                          <Clock size={14} color="#2563eb" />
                          <span>{srv.duracion_minutos} min</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectServiceToBook(srv)}
                          style={styles.btnBookService}
                        >
                          <CalendarPlus size={16} />
                          <span>Reservar</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* ==================================================== */}
      {/* 3. FOOTER DINÁMICO                                   */}
      {/* ==================================================== */}
      <footer style={styles.footer}>
        <div style={styles.footerInner}>
          <div style={styles.footerBrand}>
            <div style={styles.footerLogoBox}>
              {tenant?.logo_url ? (
                <img
                  src={tenant.logo_url}
                  alt={tenant.nombre_comercial}
                  style={styles.footerLogoImg}
                />
              ) : (
                <span style={styles.footerLogoInitials}>
                  {getTenantInitials(tenant?.nombre_comercial)}
                </span>
              )}
            </div>
            <div>
              <div style={{ fontWeight: 700, color: '#0f172a', fontSize: 15 }}>
                {tenant?.nombre_comercial}
              </div>
              {tenant?.direccion && (
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>
                  {tenant.direccion} {tenant.telefono ? `• Tel: ${tenant.telefono}` : ''}
                </div>
              )}
            </div>
          </div>

          <div style={styles.footerCopy}>
            &copy; {new Date().getFullYear()} <strong>{tenant?.nombre_comercial}</strong> &bull; Sistema ShearGrid
          </div>
        </div>
      </footer>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    backgroundColor: '#f8fafc',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    color: '#0f172a',
    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    padding: 24,
  },
  errorFullContainer: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    padding: 24,
  },
  errorCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 16,
    padding: '40px 32px',
    maxWidth: 420,
    textAlign: 'center',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
  },
  heroBanner: {
    position: 'relative',
    width: '100%',
    height: 'clamp(280px, 35vw, 360px)',
    minHeight: 280,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    display: 'flex',
    alignItems: 'flex-end',
  },
  heroOverlay: {
    width: '100%',
    height: '100%',
    background:
      'linear-gradient(to top, rgba(15, 23, 42, 0.82) 0%, rgba(15, 23, 42, 0.35) 50%, rgba(0, 0, 0, 0.1) 100%)',
    display: 'flex',
    alignItems: 'flex-end',
  },
  heroContainer: {
    maxWidth: 1240,
    width: '100%',
    margin: '0 auto',
    padding: '0 24px 32px',
  },
  brandIdentityRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 20,
    flexWrap: 'wrap',
  },
  logoWrapper: {
    width: 88,
    height: 88,
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    border: '3px solid #ffffff',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  logoImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  logoFallback: {
    width: '100%',
    height: '100%',
    background: 'linear-gradient(135deg, #2563eb 0%, #1e40af 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoInitials: {
    fontSize: 26,
    fontWeight: 800,
    color: '#ffffff',
    letterSpacing: '0.03em',
  },
  brandTextCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    flex: 1,
    minWidth: 240,
  },
  barberiaTitle: {
    fontSize: 'clamp(1.85rem, 4.2vw, 2.75rem)',
    fontWeight: 800,
    color: '#ffffff',
    margin: 0,
    letterSpacing: '-0.025em',
    textShadow: '0 2px 10px rgba(0, 0, 0, 0.75)',
  },
  barberiaBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    backdropFilter: 'blur(8px)',
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 700,
    padding: '4px 10px',
    borderRadius: 999,
    border: '1px solid rgba(255, 255, 255, 0.35)',
  },
  subtleMetaBar: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 18,
  },
  subtleMetaItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    fontSize: 14,
    fontWeight: 500,
    color: '#ffffff',
    textDecoration: 'none',
    textShadow: '0 1px 6px rgba(0, 0, 0, 0.85)',
  },
  mainContainer: {
    maxWidth: 1240,
    width: '100%',
    margin: '0 auto',
    padding: '0 24px 64px',
    flex: 1,
  },
  openPresentationSection: {
    backgroundColor: 'transparent',
    padding: '32px 0 28px',
    marginBottom: 24,
    borderBottom: '1px solid #e2e8f0',
  },
  openPresentationRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
  },
  openAboutBlock: {
    maxWidth: 720,
    flex: '1 1 340px',
  },
  openSectionBadge: {
    display: 'inline-block',
    fontSize: 12,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: '#2563eb',
  },
  openAboutHeading: {
    fontSize: 'clamp(1.2rem, 2.2vw, 1.45rem)',
    fontWeight: 800,
    color: '#0f172a',
    margin: '4px 0 8px',
    letterSpacing: '-0.015em',
  },
  openAboutParagraph: {
    margin: 0,
    color: '#475569',
    fontSize: 14.5,
    lineHeight: 1.6,
  },
  openMetricsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    fontSize: 14,
  },
  openMetricItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  checkIconEmerald: {
    color: '#10b981',
    fontWeight: 800,
    fontSize: 15,
  },
  checkIconBlue: {
    color: '#2563eb',
    fontWeight: 800,
    fontSize: 15,
  },
  btnQuickWizardCta: {
    marginTop: 6,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 10,
    padding: '11px 18px',
    fontSize: 13.5,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.28)',
  },
  catalogSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  catalogHeaderCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 800,
    color: '#0f172a',
    margin: 0,
    letterSpacing: '-0.015em',
  },
  searchBarWrapper: {
    position: 'relative',
    width: '100%',
    maxWidth: 520,
  },
  searchIcon: {
    position: 'absolute',
    left: 14,
    top: '50%',
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
  },
  searchInput: {
    width: '100%',
    padding: '11px 40px 11px 42px',
    borderRadius: 10,
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    fontSize: 14,
    color: '#0f172a',
    outline: 'none',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
    boxSizing: 'border-box',
  },
  searchClearBtn: {
    position: 'absolute',
    right: 12,
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'none',
    border: 'none',
    fontSize: 18,
    color: '#94a3b8',
    cursor: 'pointer',
    padding: 0,
  },
  categoryFilterBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    overflowX: 'auto',
    paddingBottom: 4,
  },
  categoryFilterBtn: {
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    color: '#475569',
    borderRadius: 999,
    padding: '7px 14px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    transition: 'all 0.15s ease',
  },
  categoryFilterBtnActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
    color: '#ffffff',
  },
  categoryCountBadge: {
    fontSize: 11,
    padding: '2px 6px',
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
    color: '#64748b',
    fontWeight: 700,
  },
  categoryCountBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    color: '#ffffff',
  },
  emptyCatalogBox: {
    backgroundColor: '#ffffff',
    border: '1px dashed #cbd5e1',
    borderRadius: 14,
    padding: '44px 24px',
    textAlign: 'center',
  },
  catalogGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
    gap: 20,
  },
  serviceCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 14,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
  },
  mediaWrapper: {
    position: 'relative',
    width: '100%',
    height: 165,
    backgroundColor: '#f8fafc',
    overflow: 'hidden',
  },
  serviceImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
  },
  imageFallback: {
    width: '100%',
    height: '100%',
    background: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  fallbackIconRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackCaption: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: 600,
    textTransform: 'uppercase',
  },
  mediaTopBadges: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    pointerEvents: 'none',
  },
  categoryPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    border: '1px solid #e2e8f0',
    color: '#0f172a',
    fontSize: 11,
    fontWeight: 600,
    padding: '3px 8px',
    borderRadius: 999,
  },
  popularPill: {
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#2563eb',
    fontSize: 11,
    fontWeight: 700,
    padding: '3px 8px',
    borderRadius: 999,
  },
  cardBody: {
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    gap: 10,
  },
  cardHeaderInfo: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
    lineHeight: 1.3,
  },
  priceHighlight: {
    fontSize: 16,
    fontWeight: 800,
    color: '#0f172a',
    whiteSpace: 'nowrap',
  },
  serviceDesc: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 1.5,
    margin: 0,
    flex: 1,
  },
  metaPriceRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTop: '1px solid #f1f5f9',
    gap: 10,
  },
  durationBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f1f5f9',
    border: '1px solid #e2e8f0',
    borderRadius: 6,
    padding: '4px 8px',
    fontSize: 12,
    fontWeight: 600,
    color: '#475569',
  },
  btnBookService: {
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 8,
    padding: '8px 14px',
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    transition: 'background-color 0.15s ease',
  },
  btnSecondary: {
    display: 'inline-block',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    borderRadius: 8,
    padding: '10px 20px',
    fontSize: 14,
    textDecoration: 'none',
    fontWeight: 600,
  },
  footer: {
    borderTop: '1px solid #e2e8f0',
    backgroundColor: '#ffffff',
    padding: '24px',
    marginTop: 'auto',
  },
  footerInner: {
    maxWidth: 1240,
    margin: '0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
  },
  footerBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  footerLogoBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    border: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  footerLogoImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  footerLogoInitials: {
    fontSize: 13,
    fontWeight: 800,
    color: '#2563eb',
  },
  footerCopy: {
    fontSize: 13,
    color: '#64748b',
  },
};

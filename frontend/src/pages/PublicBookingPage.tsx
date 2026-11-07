import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import { Tenant, Servicio, Usuario } from '../types';
import {
  MapPin,
  Phone,
  Clock,
  CalendarPlus,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';

const DEFAULT_BANNER_URL =
  'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1920&q=80';

export const PublicBookingPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [selectedCategoria, setSelectedCategoria] = useState<string>('TODOS');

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
      })
      .catch((err) => {
        setErrorMsg(err.message || 'No fue posible cargar el catálogo de la barbería.');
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
    if (!name) return 'BF';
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

  const serviciosFiltrados =
    selectedCategoria === 'TODOS'
      ? servicios
      : servicios.filter((s) => s.categoria === selectedCategoria);

  return (
    <div style={styles.page}>
      {/* ==================================================== */}
      {/* 1. CABECERA HERO LIMPIA Y SIN CONTENEDORES           */}
      {/* ==================================================== */}
      <header
        style={{
          ...styles.heroBanner,
          backgroundImage: `url("${bannerBg}")`,
        }}
      >
        {/* Degradado orgánico que funde la imagen directamente con el fondo #090d16 */}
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
                <h1 style={styles.barberiaTitle}>{tenant?.nombre_comercial}</h1>

                <div style={styles.subtleMetaBar}>
                  {tenant?.direccion && (
                    <span style={styles.subtleMetaItem}>
                      <MapPin size={15} color="#60a5fa" />
                      <span>{tenant.direccion}</span>
                    </span>
                  )}
                  {tenant?.telefono && (
                    <a href={`tel:${tenant.telefono}`} style={styles.subtleMetaItem}>
                      <Phone size={15} color="#34d399" />
                      <span>{tenant.telefono}</span>
                    </a>
                  )}
                  <span style={styles.subtleMetaItem}>
                    <Clock size={15} color="#fbbf24" />
                    <span>Atención continua con cita previa</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ==================================================== */}
      {/* 2. CUERPO PRINCIPAL: SOBRE NOSOTROS + CATÁLOGO       */}
      {/* ==================================================== */}
      <main style={styles.mainContainer}>
        {/* SECCIÓN TIPOGRÁFICA LIMPIA Y ABIERTA SOBRE EL FONDO (SIN TARJETAS NI BORDES) */}
        <section style={styles.openPresentationSection}>
          <div style={styles.openPresentationRow}>
            {/* Presentación abierta */}
            <div style={styles.openAboutBlock}>
              <span style={styles.openSectionBadge}>
                Quiénes Somos &bull; Sobre Nosotros
              </span>
              <h2 style={styles.openAboutHeading}>
                Sobre {tenant?.nombre_comercial}
              </h2>
              <p style={styles.openAboutParagraph}>
                {tenant?.descripcion && tenant.descripcion.trim().length > 0
                  ? tenant.descripcion
                  : `Bienvenidos a ${tenant?.nombre_comercial || 'nuestra barbería'}. Expertos en cuidado masculino y estilo.`}
              </p>
            </div>

            {/* Indicadores en texto plano sin caja */}
            <div style={styles.openMetricsList}>
              <div style={styles.openMetricItem}>
                <span style={styles.checkIconEmerald}>✓</span>
                <span>
                  <strong style={{ color: '#f8fafc' }}>Reserva 100% Garantizada</strong>
                </span>
              </div>
              <div style={styles.openMetricItem}>
                <span style={styles.checkIconBlue}>✓</span>
                <span>
                  <strong style={{ color: '#f8fafc' }}>
                    {barberos.length} {barberos.length === 1 ? 'Barbero Disponible' : 'Barberos Disponibles'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* CABECERA Y FILTROS DEL CATÁLOGO DE SERVICIOS */}
        <div style={styles.catalogHeaderRow}>
          <div>
            <h2 style={styles.sectionTitle}>Catálogo de Servicios</h2>
            <p style={styles.sectionSubtitle}>
              Elige el servicio que deseas realizarte y presiona <strong>"Reservar Cita"</strong> para continuar
            </p>
          </div>

          {categoriasUnicas.length > 2 && (
            <div style={styles.categoryFilterBar}>
              {categoriasUnicas.map((cat) => {
                const active = selectedCategoria === cat;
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
                    {cat === 'TODOS' ? 'Todos los servicios' : cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* GRILLA DEL CATÁLOGO DE SERVICIOS */}
        {serviciosFiltrados.length === 0 ? (
          <div style={styles.emptyCatalogBox}>
            <AlertCircle size={32} color="#64748b" style={{ marginBottom: 10 }} />
            <p style={{ color: '#94a3b8', margin: 0, fontSize: 15 }}>
              No hay servicios registrados en esta categoría actualmente.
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
                          <ImageIcon size={26} color="#60a5fa" />
                        </div>
                        <span style={styles.fallbackCaption}>
                          {srv.categoria || 'Servicio Profesional'}
                        </span>
                      </div>
                    )}

                    <div style={styles.mediaTopBadges}>
                      {srv.categoria && (
                        <span style={styles.categoryPill}>{srv.categoria}</span>
                      )}
                      {srv.popular && (
                        <span style={styles.popularPill}>★ Destacado</span>
                      )}
                    </div>
                  </div>

                  <div style={styles.cardBody}>
                    <h3 style={styles.serviceName}>{srv.nombre}</h3>

                    <p style={styles.serviceDesc}>
                      {srv.descripcion ||
                        'Atención personalizada con técnicas modernas de barbería y acabado de primera calidad.'}
                    </p>

                    <div style={styles.metaPriceRow}>
                      <div style={styles.durationBadge}>
                        <Clock size={14} color="#38bdf8" />
                        <span>{srv.duracion_minutos} min</span>
                      </div>

                      <div style={styles.priceBadge}>
                        {formatPrecioCOP(precioNum)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectServiceToBook(srv)}
                      style={styles.btnBookService}
                    >
                      <CalendarPlus size={18} />
                      <span>Reservar Cita</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* ==================================================== */}
      {/* 3. FOOTER DINÁMICO CON BRANDING DEL TENANT           */}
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
              <div style={{ fontWeight: 700, color: '#f8fafc', fontSize: 15 }}>
                {tenant?.nombre_comercial}
              </div>
              {tenant?.direccion && (
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  {tenant.direccion} {tenant.telefono ? `• Tel: ${tenant.telefono}` : ''}
                </div>
              )}
            </div>
          </div>

          <div style={styles.footerCopy}>
            &copy; {new Date().getFullYear()} <strong>{tenant?.nombre_comercial}</strong> &bull; Todos los derechos reservados
          </div>
        </div>
      </footer>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    backgroundColor: '#090d16',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    color: '#f8fafc',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#090d16',
    padding: 24,
  },
  errorFullContainer: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#090d16',
    padding: 24,
  },
  errorCard: {
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: 16,
    padding: '40px 32px',
    maxWidth: 420,
    textAlign: 'center',
  },
  heroBanner: {
    position: 'relative',
    width: '100%',
    height: 'clamp(256px, 32vw, 320px)',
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
      'linear-gradient(to top, #090d16 0%, rgba(9, 13, 22, 0.58) 52%, rgba(0, 0, 0, 0.12) 100%)',
    display: 'flex',
    alignItems: 'flex-end',
  },
  heroContainer: {
    maxWidth: 1240,
    width: '100%',
    margin: '0 auto',
    padding: '0 24px 28px',
  },
  brandIdentityRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 20,
    flexWrap: 'wrap',
  },
  logoWrapper: {
    width: 84,
    height: 84,
    borderRadius: '50%',
    backgroundColor: '#0f172a',
    border: '2px solid rgba(255, 255, 255, 0.35)',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.65)',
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
    background: 'linear-gradient(135deg, #1d4ed8 0%, #0f172a 100%)',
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
    textShadow: '0 3px 14px rgba(0, 0, 0, 0.85)',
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
    fontSize: 13.5,
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.92)',
    textDecoration: 'none',
    textShadow: '0 1px 6px rgba(0, 0, 0, 0.85)',
  },
  mainContainer: {
    maxWidth: 1240,
    width: '100%',
    margin: '0 auto',
    padding: '16px 24px 64px',
    flex: 1,
  },
  openPresentationSection: {
    backgroundColor: 'transparent',
    padding: '24px 0 28px',
    marginBottom: 28,
    borderBottom: '1px solid rgba(30, 41, 59, 0.75)',
  },
  openPresentationRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 32,
  },
  openAboutBlock: {
    maxWidth: 680,
    flex: '1 1 340px',
    backgroundColor: 'transparent',
  },
  openSectionBadge: {
    display: 'inline-block',
    fontSize: 12,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: '#60a5fa',
  },
  openAboutHeading: {
    fontSize: 'clamp(1.25rem, 2.5vw, 1.5rem)',
    fontWeight: 800,
    color: '#ffffff',
    margin: '6px 0 8px',
    letterSpacing: '-0.015em',
  },
  openAboutParagraph: {
    margin: 0,
    color: '#cbd5e1',
    fontSize: 15,
    lineHeight: 1.7,
  },
  openMetricsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    color: '#cbd5e1',
    fontSize: 14,
    paddingTop: 4,
    backgroundColor: 'transparent',
  },
  openMetricItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    lineHeight: 1.5,
  },
  checkIconEmerald: {
    color: '#34d399',
    fontWeight: 800,
    fontSize: 15,
    flexShrink: 0,
  },
  checkIconBlue: {
    color: '#60a5fa',
    fontWeight: 800,
    fontSize: 15,
    flexShrink: 0,
  },
  catalogHeaderRow: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 'clamp(1.35rem, 3vw, 1.75rem)',
    fontWeight: 800,
    color: '#ffffff',
    margin: 0,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    margin: '4px 0 0',
  },
  categoryFilterBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    overflowX: 'auto',
    paddingBottom: 4,
  },
  categoryFilterBtn: {
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    color: '#94a3b8',
    borderRadius: 999,
    padding: '8px 16px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  categoryFilterBtnActive: {
    backgroundColor: '#2563eb',
    borderColor: '#3b82f6',
    color: '#ffffff',
  },
  emptyCatalogBox: {
    backgroundColor: '#0f172a',
    border: '1px dashed #334155',
    borderRadius: 16,
    padding: '48px 24px',
    textAlign: 'center',
  },
  catalogGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
    gap: 22,
  },
  serviceCard: {
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: 18,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
    transition: 'transform 0.2s ease, border-color 0.2s ease',
  },
  mediaWrapper: {
    position: 'relative',
    width: '100%',
    height: 175,
    backgroundColor: '#131c31',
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
    background: 'radial-gradient(circle at center, #1e293b 0%, #0f172a 100%)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fallbackIconRing: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(37, 99, 235, 0.14)',
    border: '1px solid rgba(59, 130, 246, 0.35)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackCaption: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  mediaTopBadges: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    pointerEvents: 'none',
  },
  categoryPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    border: '1px solid rgba(148, 163, 184, 0.25)',
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: 600,
    padding: '4px 10px',
    borderRadius: 999,
    backdropFilter: 'blur(6px)',
  },
  popularPill: {
    backgroundColor: 'rgba(234, 179, 8, 0.9)',
    color: '#090d16',
    fontSize: 11,
    fontWeight: 800,
    padding: '4px 10px',
    borderRadius: 999,
  },
  cardBody: {
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    gap: 12,
  },
  serviceName: {
    fontSize: 18,
    fontWeight: 700,
    color: '#ffffff',
    margin: 0,
    lineHeight: 1.3,
  },
  serviceDesc: {
    fontSize: 13.5,
    color: '#94a3b8',
    lineHeight: 1.55,
    margin: 0,
    flex: 1,
  },
  metaPriceRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTop: '1px solid #1e293b',
    gap: 10,
  },
  durationBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 8,
    padding: '6px 11px',
    fontSize: 12.5,
    fontWeight: 600,
    color: '#e2e8f0',
  },
  priceBadge: {
    fontSize: 16,
    fontWeight: 800,
    color: '#34d399',
  },
  btnBookService: {
    marginTop: 4,
    width: '100%',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 12,
    padding: '13px 18px',
    fontSize: 14.5,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)',
    transition: 'background-color 0.15s ease',
  },
  btnSecondary: {
    display: 'inline-block',
    backgroundColor: '#1e293b',
    color: '#ffffff',
    border: '1px solid #334155',
    borderRadius: 8,
    padding: '10px 20px',
    fontSize: 14,
    textDecoration: 'none',
  },
  footer: {
    borderTop: '1px solid #1e293b',
    backgroundColor: '#0b1120',
    padding: '28px 24px',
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
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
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
    fontSize: 14,
    fontWeight: 800,
    color: '#60a5fa',
  },
  footerCopy: {
    fontSize: 13,
    color: '#64748b',
  },
};

import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { Tenant, Servicio, Usuario } from '../types';
import { 
  Scissors, 
  MapPin, 
  Phone, 
  Clock, 
  Calendar, 
  User, 
  Mail, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  Check, 
  Send,
  Loader2
} from 'lucide-react';

export const PublicBookingPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();

  // Estados de datos
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);

  // Estados del flujo de reserva
  const [selectedServicio, setSelectedServicio] = useState<Servicio | null>(null);
  const [selectedBarbero, setSelectedBarbero] = useState<Usuario | null>(null);
  
  // Fecha (por defecto hoy en formato YYYY-MM-DD local)
  const todayStr = new Date().toISOString().split('T')[0];
  const [fecha, setFecha] = useState<string>(todayStr);

  // Disponibilidad de horas
  const [horasDisponibles, setHorasDisponibles] = useState<string[]>([]);
  const [loadingHoras, setLoadingHoras] = useState(false);
  const [selectedHora, setSelectedHora] = useState<string | null>(null);

  // Datos del Cliente (ÚNICAMENTE: nombre completo, teléfono y correo electrónico)
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteCorreo, setClienteCorreo] = useState('');
  const [notas, setNotas] = useState('');

  // Estados de envío y éxito
  const [submitting, setSubmitting] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState<any | null>(null);

  // 1. Cargar información de la barbería
  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setErrorMsg(null);

    api.getPublicBarberia(slug)
      .then((data) => {
        setTenant(data.tenant);
        setServicios(data.servicios || []);
        setBarberos(data.barberos || []);
        if (data.barberos && data.barberos.length > 0) {
          setSelectedBarbero(data.barberos[0]);
        }
      })
      .catch((err) => {
        setErrorMsg(err.message || 'No fue posible cargar el catálogo de la barbería.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [slug]);

  // 2. Consultar bloques de disponibilidad cuando cambia barbero, fecha o servicio
  useEffect(() => {
    if (!slug || !selectedBarbero || !fecha) {
      setHorasDisponibles([]);
      return;
    }

    setLoadingHoras(true);
    setSelectedHora(null);

    const duracion = selectedServicio?.duracion_minutos || 30;

    api.getPublicDisponibilidad(slug, String(selectedBarbero.id), fecha, duracion)
      .then((res) => {
        setHorasDisponibles(res.disponibles || []);
        if (res.disponibles && res.disponibles.length > 0) {
          setSelectedHora(res.disponibles[0]);
        }
      })
      .catch((err) => {
        console.error('Error al cargar disponibilidad:', err);
        setHorasDisponibles([]);
      })
      .finally(() => {
        setLoadingHoras(false);
      });
  }, [slug, selectedBarbero, fecha, selectedServicio]);

  // 3. Manejo del envío de la reserva
  const handleReservar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !selectedServicio || !selectedBarbero || !fecha || !selectedHora) {
      alert('Por favor selecciona un servicio, barbero, fecha y hora disponible.');
      return;
    }

    if (!clienteNombre.trim() || !clienteTelefono.trim() || !clienteCorreo.trim()) {
      alert('Por favor ingresa tu nombre completo, teléfono y correo electrónico.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await api.reservarCitaPublica(slug, {
        servicio_id: String(selectedServicio.id),
        barbero_id: String(selectedBarbero.id),
        fecha,
        hora_inicio: selectedHora,
        cliente_nombre: clienteNombre.trim(),
        cliente_telefono: clienteTelefono.trim(),
        cliente_correo: clienteCorreo.trim(),
        notas: notas.trim() || undefined,
      });

      setBookingSuccess(res.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setErrorMsg(err.message || 'Hubo un error al procesar tu solicitud de reserva.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatPrecio = (precio: number | string) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    }).format(Number(precio) || 0);
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <Loader2 size={40} className="spinning" color="#3b82f6" />
        <p style={{ marginTop: 16, color: '#94a3b8', fontSize: 16 }}>Cargando catálogo de la barbería...</p>
      </div>
    );
  }

  if (errorMsg && !tenant) {
    return (
      <div style={styles.errorFullContainer}>
        <div style={styles.errorCard}>
          <AlertCircle size={48} color="#ef4444" style={{ margin: '0 auto 16px' }} />
          <h2 style={{ color: '#ffffff', fontSize: 22, marginBottom: 8 }}>Barbería no disponible</h2>
          <p style={{ color: '#94a3b8', fontSize: 14, marginBottom: 24 }}>{errorMsg}</p>
          <Link to="/login" style={styles.btnSecondary}>
            Ir a inicio de sesión
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      {/* ==================================================== */}
      {/* 1. HERO / BANNER HEADER CON INFO DEL LOCAL           */}
      {/* ==================================================== */}
      <header style={styles.hero}>
        <div style={styles.heroOverlay}>
          <div style={styles.heroContent}>
            <div style={styles.badge}>
              <Sparkles size={14} color="#60a5fa" />
              <span>Reserva Online &bull; Confirmación Inmediata</span>
            </div>

            <h1 style={styles.barberiaTitle}>{tenant?.nombre_comercial}</h1>

            <div style={styles.metaRow}>
              {tenant?.direccion && (
                <div style={styles.metaItem}>
                  <MapPin size={16} color="#60a5fa" />
                  <span>{tenant.direccion}</span>
                </div>
              )}
              {tenant?.telefono && (
                <div style={styles.metaItem}>
                  <Phone size={16} color="#34d399" />
                  <span>{tenant.telefono}</span>
                </div>
              )}
              <div style={styles.metaItem}>
                <Clock size={16} color="#fbbf24" />
                <span>Horarios flexibles con barberos pro</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ==================================================== */}
      {/* PANTALLA DE ÉXITO TRAS CREAR RESERVA EN PENDIENTE    */}
      {/* ==================================================== */}
      {bookingSuccess ? (
        <main style={styles.mainContainer}>
          <div style={styles.successScreen}>
            <div style={styles.successIconBox}>
              <CheckCircle2 size={54} color="#22c55e" />
            </div>

            <h2 style={styles.successTitle}>¡Reserva Solicitada con Éxito!</h2>
            <div style={styles.statusPill}>
              Estado: <strong>PENDIENTE DE CONFIRMACIÓN</strong>
            </div>

            <p style={styles.successDesc}>
              Hemos enviado un correo automático a <strong style={{ color: '#60a5fa' }}>{bookingSuccess.cliente_correo}</strong> con un enlace único para confirmar tu asistencia.
            </p>

            <div style={styles.resumenBox}>
              <h3 style={styles.resumenTitle}>Detalles de tu solicitud:</h3>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Servicio:</span>
                <span style={styles.resumenVal}>{bookingSuccess.servicio_nombre}</span>
              </div>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Barbero:</span>
                <span style={styles.resumenVal}>{bookingSuccess.barbero_nombre}</span>
              </div>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Fecha programada:</span>
                <span style={{ ...styles.resumenVal, color: '#38bdf8' }}>{bookingSuccess.fecha}</span>
              </div>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Hora de inicio:</span>
                <span style={{ ...styles.resumenVal, color: '#38bdf8' }}>{bookingSuccess.hora_inicio} hrs</span>
              </div>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Cliente:</span>
                <span style={styles.resumenVal}>{bookingSuccess.cliente_nombre}</span>
              </div>
            </div>

            <div style={styles.noticeBox}>
              <Mail size={20} color="#60a5fa" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>
                <strong>Paso final obligatorio:</strong> Abre tu correo y haz clic en <em>"Confirmar Mi Cita Ahora"</em> para que tu barbero reserve tu turno de forma definitiva. También le enviamos una notificación a tu barbero.
              </div>
            </div>

            <button
              onClick={() => {
                setBookingSuccess(null);
                setSelectedServicio(null);
                setSelectedHora(null);
              }}
              style={styles.btnPrimary}
            >
              Realizar Otra Reserva
            </button>
          </div>
        </main>
      ) : (
        /* ==================================================== */
        /* FLUJO DE CATÁLOGO Y FORMULARIO DE RESERVA            */
        /* ==================================================== */
        <main style={styles.mainContainer}>
          {errorMsg && (
            <div style={styles.alertError}>
              <AlertCircle size={20} color="#ef4444" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div style={styles.gridColumns}>
            {/* ================================================ */}
            {/* COLUMNA IZQUIERDA: CATÁLOGO DE SERVICIOS         */}
            {/* ================================================ */}
            <div style={styles.colLeft}>
              <div style={styles.sectionHeader}>
                <div style={styles.stepBadge}>1</div>
                <div>
                  <h2 style={styles.sectionTitle}>Catálogo de Servicios</h2>
                  <p style={styles.sectionSubtitle}>
                    Selecciona el servicio que deseas agendar
                  </p>
                </div>
              </div>

              <div style={styles.servicesGrid}>
                {servicios.map((srv) => {
                  const isSelected = selectedServicio?.id === srv.id;
                  return (
                    <div
                      key={srv.id}
                      onClick={() => setSelectedServicio(srv)}
                      style={{
                        ...styles.serviceCard,
                        ...(isSelected ? styles.serviceCardActive : {})
                      }}
                    >
                      <div style={styles.serviceHeader}>
                        <div style={styles.serviceIconContainer}>
                          <Scissors size={20} color={isSelected ? '#38bdf8' : '#94a3b8'} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <h3 style={styles.serviceName}>{srv.nombre}</h3>
                            {srv.popular && (
                              <span style={styles.popularBadge}>Popular</span>
                            )}
                          </div>
                          {srv.categoria && (
                            <span style={styles.categoryBadge}>{srv.categoria}</span>
                          )}
                        </div>
                        <div style={styles.serviceRadio}>
                          {isSelected && <Check size={14} color="#ffffff" />}
                        </div>
                      </div>

                      {srv.descripcion && (
                        <p style={styles.serviceDesc}>{srv.descripcion}</p>
                      )}

                      <div style={styles.serviceFooter}>
                        <div style={styles.duration}>
                          <Clock size={14} color="#94a3b8" />
                          <span>{srv.duracion_minutos} min</span>
                        </div>
                        <div style={styles.servicePrice}>
                          {formatPrecio((srv as any).precio || srv.precio_referencial)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ================================================ */}
            {/* COLUMNA DERECHA: FORMULARIO DE RESERVA           */}
            {/* ================================================ */}
            <div style={styles.colRight}>
              <div style={styles.bookingFormCard}>
                <div style={styles.sectionHeader}>
                  <div style={styles.stepBadge}>2</div>
                  <div>
                    <h2 style={styles.sectionTitle}>Formulario de Reserva</h2>
                    <p style={styles.sectionSubtitle}>
                      {selectedServicio
                        ? `Servicio: ${selectedServicio.nombre} (${selectedServicio.duracion_minutos} min)`
                        : 'Primero escoge un servicio del catálogo'}
                    </p>
                  </div>
                </div>

                {!selectedServicio ? (
                  <div style={styles.emptyStateNotice}>
                    <Scissors size={32} color="#64748b" style={{ marginBottom: 12 }} />
                    <p style={{ color: '#94a3b8', fontSize: 14, margin: 0 }}>
                      Haz clic en uno de los servicios a la izquierda para habilitar la selección de barbero y turnos disponibles.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleReservar} style={styles.form}>
                    {/* A. Selección de Barbero Disponible */}
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel}>
                        <User size={16} color="#60a5fa" />
                        <span>Selecciona tu Barbero *</span>
                      </label>
                      <div style={styles.barberosList}>
                        {barberos.map((b) => {
                          const isSelected = selectedBarbero?.id === b.id;
                          return (
                            <div
                              key={b.id}
                              onClick={() => setSelectedBarbero(b)}
                              style={{
                                ...styles.barberoCard,
                                ...(isSelected ? styles.barberoCardActive : {})
                              }}
                            >
                              <div style={styles.barberoAvatar}>
                                {b.foto_url ? (
                                  <img
                                    src={b.foto_url}
                                    alt={b.nombre_completo}
                                    style={styles.avatarImg}
                                  />
                                ) : (
                                  <User size={20} color="#94a3b8" />
                                )}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={styles.barberoName}>{b.nombre_completo}</div>
                                <div style={styles.barberoRole}>
                                  {b.rol === 'OWNER' ? 'Master Barber' : 'Barbero Profesional'}
                                </div>
                              </div>
                              {isSelected && (
                                <div style={styles.checkCircle}>
                                  <Check size={12} color="#ffffff" />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* B. Selección de Fecha */}
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel}>
                        <Calendar size={16} color="#60a5fa" />
                        <span>Fecha de la Cita *</span>
                      </label>
                      <input
                        type="date"
                        required
                        min={todayStr}
                        value={fecha}
                        onChange={(e) => setFecha(e.target.value)}
                        className="booking-input"
                        style={styles.inputDate}
                      />
                    </div>

                    {/* C. Bloques de Hora Disponibles */}
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel}>
                        <Clock size={16} color="#60a5fa" />
                        <span>Horario Disponible *</span>
                      </label>

                      {loadingHoras ? (
                        <div style={styles.loadingHoursBox}>
                          <Loader2 size={18} className="spinning" color="#38bdf8" />
                          <span style={{ fontSize: 13, color: '#94a3b8' }}>Consultando agenda del barbero...</span>
                        </div>
                      ) : horasDisponibles.length === 0 ? (
                        <div style={styles.noHoursBox}>
                          <AlertCircle size={16} color="#f59e0b" />
                          <span>No hay turnos disponibles para este barbero en esta fecha. Selecciona otra fecha o barbero.</span>
                        </div>
                      ) : (
                        <div style={styles.hoursGrid}>
                          {horasDisponibles.map((h) => {
                            const isSelected = selectedHora === h;
                            return (
                              <button
                                key={h}
                                type="button"
                                onClick={() => setSelectedHora(h)}
                                style={{
                                  ...styles.hourBtn,
                                  ...(isSelected ? styles.hourBtnActive : {})
                                }}
                              >
                                {h}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* D. Datos del Cliente (ÚNICAMENTE: Nombre completo, Teléfono, Correo) */}
                    <div style={styles.clientSection}>
                      <h4 style={styles.clientSectionTitle}>Tus Datos de Contacto</h4>

                      <div style={styles.formGroup}>
                        <label style={styles.inputLabel}>Nombre Completo *</label>
                        <input
                          type="text"
                          required
                          placeholder="Ej. Juan Pérez"
                          value={clienteNombre}
                          onChange={(e) => setClienteNombre(e.target.value)}
                          className="booking-input"
                          style={styles.textInput}
                        />
                      </div>

                      <div style={styles.twoCols}>
                        <div style={{ flex: 1 }}>
                          <label style={styles.inputLabel}>Teléfono de Contacto *</label>
                          <input
                            type="tel"
                            required
                            placeholder="Ej. +57 300 123 4567"
                            value={clienteTelefono}
                            onChange={(e) => setClienteTelefono(e.target.value)}
                            className="booking-input"
                            style={styles.textInput}
                          />
                        </div>

                        <div style={{ flex: 1 }}>
                          <label style={styles.inputLabel}>Correo Electrónico *</label>
                          <input
                            type="email"
                            required
                            placeholder="tu@correo.com"
                            value={clienteCorreo}
                            onChange={(e) => setClienteCorreo(e.target.value)}
                            className="booking-input"
                            style={styles.textInput}
                          />
                        </div>
                      </div>

                      <div style={styles.formGroup}>
                        <label style={styles.inputLabel}>Notas o Instrucciones (Opcional)</label>
                        <input
                          type="text"
                          placeholder="Ej. Prefiero degradado medio o piel sensible"
                          value={notas}
                          onChange={(e) => setNotas(e.target.value)}
                          className="booking-input"
                          style={styles.textInput}
                        />
                      </div>
                    </div>

                    {/* Botón de Envío */}
                    <button
                      type="submit"
                      disabled={submitting || !selectedHora || horasDisponibles.length === 0}
                      style={{
                        ...styles.btnSubmit,
                        ...(submitting || !selectedHora ? styles.btnDisabled : {})
                      }}
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={18} className="spinning" />
                          <span>Procesando Reserva Preliminar...</span>
                        </>
                      ) : (
                        <>
                          <Send size={18} />
                          <span>Solicitar Reserva (Estado Pendiente)</span>
                        </>
                      )}
                    </button>

                    <p style={styles.legalDisclaimer}>
                      Al solicitar tu cita, recibirás un correo electrónico de confirmación con el enlace de validación para asegurar tu cupo.
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Footer Público */}
      <footer style={styles.footer}>
        <div style={styles.footerInner}>
          <div style={styles.footerBrand}>
            <Scissors size={20} color="#3b82f6" />
            <span style={{ fontWeight: 700, color: '#f8fafc' }}>{tenant?.nombre_comercial}</span>
          </div>
          <div style={styles.footerCopy}>
            Impulsado por <strong style={{ color: '#60a5fa' }}>BarberFlow</strong> &bull; Sistema Multi-Tenant para Barberías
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
  hero: {
    background: 'linear-gradient(135deg, #0b132b 0%, #1c2541 50%, #1e1b4b 100%)',
    borderBottom: '1px solid #1e293b',
    position: 'relative',
  },
  heroOverlay: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '48px 24px 40px',
  },
  heroContent: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 16,
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    color: '#60a5fa',
    border: '1px solid rgba(59, 130, 246, 0.3)',
    borderRadius: 20,
    padding: '6px 14px',
    fontSize: 12,
    fontWeight: 600,
  },
  barberiaTitle: {
    fontSize: 34,
    fontWeight: 800,
    color: '#ffffff',
    margin: 0,
    letterSpacing: '-0.02em',
  },
  metaRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 20,
    marginTop: 4,
  },
  metaItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    color: '#cbd5e1',
  },
  mainContainer: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '36px 24px 64px',
  },
  gridColumns: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 32,
    alignItems: 'start',
  },
  colLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  colRight: {
    position: 'sticky',
    top: 24,
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    marginBottom: 8,
  },
  stepBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: 15,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 700,
    color: '#f8fafc',
    margin: 0,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    margin: '3px 0 0',
  },
  servicesGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  serviceCard: {
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: 14,
    padding: '18px 20px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  serviceCardActive: {
    backgroundColor: '#172554',
    borderColor: '#3b82f6',
    boxShadow: '0 0 0 2px rgba(59, 130, 246, 0.3)',
  },
  serviceHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 14,
  },
  serviceIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: 600,
    color: '#ffffff',
    margin: 0,
  },
  popularBadge: {
    fontSize: 10,
    fontWeight: 700,
    backgroundColor: 'rgba(234, 179, 8, 0.2)',
    color: '#facc15',
    border: '1px solid rgba(234, 179, 8, 0.4)',
    borderRadius: 6,
    padding: '2px 6px',
    textTransform: 'uppercase',
  },
  categoryBadge: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
    display: 'block',
  },
  serviceRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    border: '2px solid #3b82f6',
    backgroundColor: '#2563eb',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  serviceDesc: {
    fontSize: 13,
    color: '#94a3b8',
    margin: '12px 0',
    lineHeight: 1.5,
  },
  serviceFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTop: '1px solid #1e293b',
  },
  duration: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    color: '#94a3b8',
  },
  servicePrice: {
    fontSize: 17,
    fontWeight: 700,
    color: '#34d399',
  },
  bookingFormCard: {
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: 16,
    padding: '24px 24px',
    boxShadow: '0 8px 30px rgba(0, 0, 0, 0.3)',
  },
  emptyStateNotice: {
    backgroundColor: '#0b1120',
    border: '1px dashed #1e293b',
    borderRadius: 12,
    padding: 32,
    textAlign: 'center',
    marginTop: 16,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
    marginTop: 18,
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  formLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    fontWeight: 600,
    color: '#e2e8f0',
  },
  barberosList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  barberoCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '10px 14px',
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  barberoCardActive: {
    backgroundColor: '#1e3a8a',
    borderColor: '#3b82f6',
  },
  barberoAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0f172a',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  barberoName: {
    fontSize: 14,
    fontWeight: 600,
    color: '#ffffff',
  },
  barberoRole: {
    fontSize: 11,
    color: '#94a3b8',
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#3b82f6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputDate: {
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 8,
    padding: '10px 14px',
    color: '#ffffff',
    fontSize: 14,
    outline: 'none',
  },
  loadingHoursBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '12px 16px',
    backgroundColor: '#1e293b',
    borderRadius: 8,
  },
  noHoursBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 14px',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    border: '1px solid rgba(245, 158, 11, 0.3)',
    borderRadius: 8,
    fontSize: 13,
    color: '#fbbf24',
  },
  hoursGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 8,
  },
  hourBtn: {
    padding: '8px 4px',
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 8,
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'center',
    transition: 'all 0.15s ease',
  },
  hourBtnActive: {
    backgroundColor: '#2563eb',
    borderColor: '#3b82f6',
    color: '#ffffff',
    boxShadow: '0 2px 8px rgba(37, 99, 235, 0.4)',
  },
  clientSection: {
    borderTop: '1px solid #1e293b',
    paddingTop: 18,
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  clientSectionTitle: {
    fontSize: 15,
    fontWeight: 700,
    color: '#38bdf8',
    margin: 0,
  },
  inputLabel: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 6,
    display: 'block',
  },
  textInput: {
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 8,
    padding: '10px 14px',
    color: '#ffffff',
    fontSize: 14,
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
  },
  twoCols: {
    display: 'flex',
    gap: 12,
  },
  btnSubmit: {
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 10,
    padding: '14px 20px',
    fontSize: 15,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)',
    transition: 'all 0.2s ease',
  },
  btnDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
    boxShadow: 'none',
  },
  legalDisclaimer: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
    margin: 0,
    lineHeight: 1.4,
  },
  alertError: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    color: '#fca5a5',
    padding: '12px 16px',
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 14,
    marginBottom: 24,
  },
  successScreen: {
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: 20,
    padding: '48px 36px',
    maxWidth: 620,
    margin: '0 auto',
    textAlign: 'center',
    boxShadow: '0 12px 40px rgba(0, 0, 0, 0.5)',
  },
  successIconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 20px',
  },
  successTitle: {
    fontSize: 26,
    fontWeight: 800,
    color: '#ffffff',
    margin: '0 0 10px',
  },
  statusPill: {
    display: 'inline-block',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    border: '1px solid rgba(245, 158, 11, 0.3)',
    color: '#fbbf24',
    padding: '6px 14px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 600,
    marginBottom: 16,
  },
  successDesc: {
    fontSize: 15,
    color: '#cbd5e1',
    lineHeight: 1.6,
    maxWidth: 500,
    margin: '0 auto 24px',
  },
  resumenBox: {
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 12,
    padding: '20px 24px',
    textAlign: 'left',
    marginBottom: 24,
  },
  resumenTitle: {
    fontSize: 14,
    fontWeight: 700,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    margin: '0 0 14px',
  },
  resumenItem: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '8px 0',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    fontSize: 14,
  },
  resumenLabel: {
    color: '#94a3b8',
  },
  resumenVal: {
    color: '#f8fafc',
    fontWeight: 600,
  },
  noticeBox: {
    display: 'flex',
    gap: 12,
    backgroundColor: '#172554',
    border: '1px solid #1e40af',
    borderRadius: 10,
    padding: '14px 18px',
    textAlign: 'left',
    marginBottom: 28,
  },
  btnPrimary: {
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 10,
    padding: '12px 24px',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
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
    maxWidth: 1200,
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
    gap: 8,
    fontSize: 15,
  },
  footerCopy: {
    fontSize: 13,
    color: '#64748b',
  },
};

import React, { useEffect, useState } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import { hoyEnBogota } from '../utils/fecha';
import { Tenant, Servicio, Usuario } from '../types';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Calendar,
  User,
  Mail,
  CheckCircle2,
  AlertCircle,
  Check,
  Send,
  Loader2,
  RefreshCw,
  Image as ImageIcon,
} from 'lucide-react';

interface BookingLocationState {
  servicioId?: string;
  servicioNombre?: string;
  servicio?: Servicio;
}

const CODIGOS_PAIS = [
  { codigo: '57', label: '+57 🇨🇴' },
  { codigo: '52', label: '+52 🇲🇽' },
  { codigo: '1', label: '+1 🇺🇸' },
  { codigo: '34', label: '+34 🇪🇸' },
  { codigo: '54', label: '+54 🇦🇷' },
  { codigo: '56', label: '+56 🇨🇱' },
  { codigo: '51', label: '+51 🇵🇪' },
  { codigo: '593', label: '+593 🇪🇨' },
  { codigo: '58', label: '+58 🇻🇪' },
  { codigo: '507', label: '+507 🇵🇦' },
  { codigo: '506', label: '+506 🇨🇷' },
  { codigo: '55', label: '+55 🇧🇷' },
];

export const BookingFlowPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const routeState = (location.state as BookingLocationState | null) || null;

  // Control de pasos del Wizard (Paso 1: Servicio + Barbero | Paso 2: Fecha/Hora + Contacto)
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  // Estados de datos del negocio
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [pausasBloqueos, setPausasBloqueos] = useState<
    { barbero_id: string; fecha: string; hora_inicio: string; hora_fin: string; motivo?: string }[]
  >([]);

  // Bloque 1: Servicio seleccionado (con opción de cambiar en línea)
  const [selectedServicio, setSelectedServicio] = useState<Servicio | null>(
    routeState?.servicio || null
  );
  const [changingService, setChangingService] = useState(false);

  // Bloque 2: Barbero seleccionado (requerido para avanzar al Paso 2)
  const [selectedBarbero, setSelectedBarbero] = useState<Usuario | null>(null);

  // Bloque 3: Fecha y bloque horario
  const todayStr = hoyEnBogota();
  const [fecha, setFecha] = useState<string>(todayStr);
  const [horasDisponibles, setHorasDisponibles] = useState<string[]>([]);
  const [loadingHoras, setLoadingHoras] = useState(false);
  const [selectedHora, setSelectedHora] = useState<string | null>(null);

  // Bloque 4: Datos de contacto simplificados (sin campo de notas)
  const [clienteNombre, setClienteNombre] = useState('');
  const [codigoPais, setCodigoPais] = useState('57');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteCorreo, setClienteCorreo] = useState('');

  // Envío y confirmación preliminar
  const [submitting, setSubmitting] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState<any | null>(null);

  // Limpiar cualquier query string en caso de acceso heredado con ?servicio_id=...
  useEffect(() => {
    if (slug && location.search) {
      navigate(`/${slug}/reservar`, { replace: true, state: routeState });
    }
  }, [slug, location.search, navigate, routeState]);

  // 1. Cargar datos del tenant, servicios y barberos
  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setErrorMsg(null);

    api
      .getPublicBarberia(slug)
      .then((data) => {
        setTenant(data.tenant);
        const listaServicios: Servicio[] = data.servicios || [];
        const listaBarberos: Usuario[] = data.barberos || [];
        setServicios(listaServicios);
        setBarberos(listaBarberos);
        setPausasBloqueos(data.pausas_bloqueos || []);

        // Fallback / Protección: si no hay servicios configurados, redirigir al catálogo
        if (listaServicios.length === 0) {
          navigate(`/${slug}`, { replace: true });
          return;
        }

        // Preseleccionar servicio desde location.state o abrir el selector en el Paso 1
        const stateServiceId = routeState?.servicioId || routeState?.servicio?.id;
        if (stateServiceId) {
          const foundService =
            listaServicios.find((s) => String(s.id) === String(stateServiceId)) ||
            listaServicios[0] ||
            null;
          setSelectedServicio(foundService);
          setChangingService(false);
        } else {
          // Si recarga o entra directamente sin estado, seleccionar el primero y abrir lista de servicios en Paso 1
          setSelectedServicio(listaServicios[0] || null);
          setChangingService(true);
        }
      })
      .catch((err) => {
        setErrorMsg(err.message || 'No fue posible cargar la información de agendamiento.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [slug]);

  // 2. Consultar disponibilidad de horarios al cambiar barbero, fecha, servicio o paso
  useEffect(() => {
    if (!slug || !selectedBarbero || !fecha) {
      setHorasDisponibles([]);
      return;
    }

    setLoadingHoras(true);
    setSelectedHora(null);

    const duracion = selectedServicio?.duracion_minutos || 30;

    const toMinutes = (timeStr: string): number => {
      const [hh, mm] = String(timeStr || '00:00')
        .substring(0, 5)
        .split(':')
        .map(Number);
      return (hh || 0) * 60 + (mm || 0);
    };

    api
      .getPublicDisponibilidad(slug, String(selectedBarbero.id), fecha, duracion)
      .then((res) => {
        const rawLibres = res.disponibles || [];
        const bloqueosApi = res.bloqueos || [];
        const bloqueosCache = pausasBloqueos.filter(
          (b) =>
            String(b.barbero_id) === String(selectedBarbero.id) &&
            String(b.fecha).substring(0, 10) === String(fecha).substring(0, 10)
        );
        const todosBloqueos = [...bloqueosApi, ...bloqueosCache];

        const libres = rawLibres.filter((slot) => {
          const slotStart = toMinutes(slot);
          const slotEnd = slotStart + duracion;
          const solapaConBloqueo = todosBloqueos.some((b) => {
            const bStart = toMinutes(b.hora_inicio);
            const bEnd = toMinutes(b.hora_fin);
            return slotStart < bEnd && slotEnd > bStart;
          });
          return !solapaConBloqueo;
        });

        setHorasDisponibles(libres);
        if (libres.length > 0) {
          setSelectedHora(libres[0]);
        }
      })
      .catch((err) => {
        console.error('Error al consultar disponibilidad:', err);
        setHorasDisponibles([]);
      })
      .finally(() => {
        setLoadingHoras(false);
      });
  }, [slug, selectedBarbero, fecha, selectedServicio, currentStep, pausasBloqueos]);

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

  const handleChangeService = (srv: Servicio) => {
    setSelectedServicio(srv);
    setChangingService(false);
    if (slug) {
      navigate(`/${slug}/reservar`, {
        replace: true,
        state: {
          servicioId: String(srv.id),
          servicioNombre: srv.nombre,
          servicio: srv,
        },
      });
    }
  };

  const handleGoToStep2 = () => {
    if (!selectedServicio || !selectedBarbero) return;
    setErrorMsg(null);
    setCurrentStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToStep1 = () => {
    setErrorMsg(null);
    setCurrentStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmarSolicitud = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !selectedServicio || !selectedBarbero || !fecha || !selectedHora) {
      alert('Por favor completa la selección de servicio, barbero, fecha y bloque horario.');
      return;
    }

    const soloDigitos = clienteTelefono.replace(/\D/g, '');
    if (!clienteNombre.trim() || !soloDigitos || !clienteCorreo.trim()) {
      alert('Por favor ingresa tu nombre completo, teléfono celular y correo electrónico.');
      return;
    }

    if (soloDigitos.length !== 10) {
      setErrorMsg('El teléfono celular debe contener exactamente 10 dígitos numéricos.');
      return;
    }

    const telefonoUnificado = `${codigoPais.replace(/\D/g, '')}${soloDigitos}`;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await api.reservarCitaPublica(slug, {
        servicio_id: String(selectedServicio.id),
        barbero_id: String(selectedBarbero.id),
        fecha,
        hora_inicio: selectedHora,
        cliente_nombre: clienteNombre.trim(),
        cliente_telefono: telefonoUnificado,
        cliente_correo: clienteCorreo.trim(),
      });

      setBookingSuccess(res.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setErrorMsg(err.message || 'Hubo un problema al procesar tu solicitud de cita.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <Loader2 size={42} className="spinning" color="#3b82f6" />
        <p style={{ marginTop: 14, color: '#94a3b8', fontSize: 15 }}>
          Preparando agenda de reserva...
        </p>
      </div>
    );
  }

  if (errorMsg && !tenant) {
    return (
      <div style={styles.errorFullContainer}>
        <div style={styles.errorCard}>
          <AlertCircle size={48} color="#ef4444" style={{ margin: '0 auto 16px' }} />
          <h2 style={{ color: '#0f172a', fontSize: 21, marginBottom: 8 }}>
            Agenda no disponible
          </h2>
          <p style={{ color: '#64748b', fontSize: 14, marginBottom: 24 }}>{errorMsg}</p>
          <Link to={`/${slug || ''}`} style={styles.btnSecondary}>
            Volver al catálogo
          </Link>
        </div>
      </div>
    );
  }

  const canContinueStep1 = Boolean(selectedServicio && selectedBarbero);

  return (
    <div style={styles.page}>
      {/* ==================================================== */}
      {/* BARRA SUPERIOR COMPACTA CON IDENTIDAD DEL TENANT     */}
      {/* ==================================================== */}
      <header style={styles.topHeader}>
        <div style={styles.topHeaderInner}>
          <Link to={`/${slug}`} style={styles.backButton}>
            <ArrowLeft size={18} />
            <span>Volver al Catálogo</span>
          </Link>

          <div style={styles.tenantMiniBrand}>
            <div style={styles.miniLogoBox}>
              {tenant?.logo_url ? (
                <img
                  src={tenant.logo_url}
                  alt={tenant.nombre_comercial}
                  style={styles.miniLogoImg}
                />
              ) : (
                <span style={styles.miniLogoInitials}>
                  {getTenantInitials(tenant?.nombre_comercial)}
                </span>
              )}
            </div>
            <span style={styles.miniBrandName}>{tenant?.nombre_comercial}</span>
          </div>
        </div>
      </header>

      {/* ==================================================== */}
      {/* CONTENEDOR CENTRAL CONTROLADO (WIZARD DE 2 PASOS)    */}
      {/* ==================================================== */}
      <main style={styles.flowContainer}>
        {bookingSuccess ? (
          <div style={styles.successCard}>
            <div style={styles.successIconBox}>
              <CheckCircle2 size={52} color="#22c55e" />
            </div>

            <h1 style={styles.successTitle}>¡Solicitud de Cita Registrada!</h1>
            <div style={styles.statusPill}>
              Estado: <strong>PENDIENTE DE CONFIRMACIÓN</strong>
            </div>

            <p style={styles.successDesc}>
              Hemos enviado un correo a{' '}
              <strong style={{ color: '#2563eb' }}>{bookingSuccess.cliente_correo}</strong> con el
              enlace único para confirmar tu asistencia.
            </p>

            <div style={styles.resumenBox}>
              <h3 style={styles.resumenTitle}>Resumen de tu Cita:</h3>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Servicio:</span>
                <span style={styles.resumenVal}>{bookingSuccess.servicio_nombre}</span>
              </div>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Barbero:</span>
                <span style={styles.resumenVal}>{bookingSuccess.barbero_nombre}</span>
              </div>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Fecha:</span>
                <span style={{ ...styles.resumenVal, color: '#2563eb' }}>
                  {bookingSuccess.fecha}
                </span>
              </div>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Hora:</span>
                <span style={{ ...styles.resumenVal, color: '#2563eb' }}>
                  {bookingSuccess.hora_inicio} hrs
                </span>
              </div>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Cliente:</span>
                <span style={styles.resumenVal}>{bookingSuccess.cliente_nombre}</span>
              </div>
            </div>

            <div style={styles.noticeBox}>
              <Mail size={20} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, color: '#1e3a8a', lineHeight: 1.5 }}>
                <strong>Paso final obligatorio:</strong> Revisa tu correo electrónico y haz clic en{' '}
                <em>"Confirmar Mi Cita Ahora"</em> para asegurar tu turno en la agenda del barbero.
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate(`/${slug}`)}
              style={styles.btnPrimary}
            >
              Volver al Catálogo de {tenant?.nombre_comercial}
            </button>
          </div>
        ) : (
          <form onSubmit={handleConfirmarSolicitud} style={styles.stepsStack}>
            {/* CABECERA Y STEPPER DE 2 PASOS */}
            <div style={styles.pageHeadingBox}>
              <div style={styles.stepperIndicatorRow}>
                <span
                  style={{
                    ...styles.stepBadgePill,
                    ...(currentStep === 1 ? styles.stepBadgePillActive : styles.stepBadgePillDone),
                  }}
                >
                  {currentStep > 1 ? '✓ Paso 1: Servicio y Barbero' : 'Paso 1 de 2 • Selección Inicial'}
                </span>
                <span
                  style={{
                    ...styles.stepBadgePill,
                    ...(currentStep === 2 ? styles.stepBadgePillActive : {}),
                  }}
                >
                  Paso 2 de 2 • Horario y Contacto
                </span>
              </div>

              <h1 style={styles.flowTitle}>Agendar Tu Cita</h1>
              <p style={styles.flowSubtitle}>
                {currentStep === 1 ? (
                  <>
                    Confirma el servicio y elige a tu barbero de preferencia en{' '}
                    <strong style={{ color: '#0f172a' }}>{tenant?.nombre_comercial}</strong>
                  </>
                ) : (
                  <>
                    Selecciona la fecha, el horario disponible y completa tus datos de contacto
                  </>
                )}
              </p>
            </div>

            {errorMsg && (
              <div style={styles.alertError}>
                <AlertCircle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* ================================================================= */}
            {/* PANTALLA 1: SELECCIÓN INICIAL (SERVICIO + BARBERO)                */}
            {/* ================================================================= */}
            {currentStep === 1 && (
              <>
                {/* BLOQUE 1: SERVICIO SELECCIONADO */}
                <section style={styles.stepCard}>
                  <div style={styles.stepHeaderRow}>
                    <div style={styles.stepTitleGroup}>
                      <span style={styles.stepNumber}>1</span>
                      <div>
                        <h2 style={styles.stepTitle}>Servicio Seleccionado</h2>
                        <p style={styles.stepDesc}>Revisa o cambia el servicio que deseas agendar</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setChangingService(!changingService)}
                      style={styles.btnChangeService}
                    >
                      <RefreshCw size={14} />
                      <span>{changingService ? 'Cerrar lista' : 'Cambiar'}</span>
                    </button>
                  </div>

                  {selectedServicio && !changingService && (
                    <div style={styles.selectedServiceSummary}>
                      <div style={styles.serviceThumbBox}>
                        {selectedServicio.imagen_url ? (
                          <img
                            src={selectedServicio.imagen_url}
                            alt={selectedServicio.nombre}
                            style={styles.serviceThumbImg}
                          />
                        ) : (
                          <ImageIcon size={22} color="#2563eb" />
                        )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={styles.summaryServiceName}>{selectedServicio.nombre}</div>
                        <div style={styles.summaryServiceMeta}>
                          <span>{selectedServicio.categoria || 'Servicio'}</span>
                          <span>&bull;</span>
                          <span>{selectedServicio.duracion_minutos} min</span>
                        </div>
                      </div>

                      <div style={styles.summaryServicePrice}>
                        {formatPrecioCOP(
                          (selectedServicio as any).precio ?? selectedServicio.precio_referencial
                        )}
                      </div>
                    </div>
                  )}

                  {changingService && (
                    <div style={styles.serviceSelectorList}>
                      {servicios.map((srv) => {
                        const isCurrent = selectedServicio?.id === srv.id;
                        const precio = (srv as any).precio ?? srv.precio_referencial;
                        return (
                          <div
                            key={srv.id}
                            onClick={() => handleChangeService(srv)}
                            className="booking-item-card"
                            style={{
                              ...styles.serviceOptionItem,
                              ...(isCurrent ? styles.serviceOptionItemActive : {}),
                            }}
                          >
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700, color: '#0f172a', fontSize: 14.5 }}>
                                {srv.nombre}
                              </div>
                              <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                                {srv.duracion_minutos} min &bull; {formatPrecioCOP(precio)}
                              </div>
                            </div>
                            {isCurrent && (
                              <div style={styles.checkBadge}>
                                <Check size={14} color="#ffffff" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* BLOQUE 2: SELECCIÓN DE BARBERO */}
                <section style={styles.stepCard}>
                  <div style={styles.stepHeaderRow}>
                    <div style={styles.stepTitleGroup}>
                      <span style={styles.stepNumber}>2</span>
                      <div>
                        <h2 style={styles.stepTitle}>Selecciona tu Barbero</h2>
                        <p style={styles.stepDesc}>Elige al profesional que atenderá tu turno</p>
                      </div>
                    </div>
                  </div>

                  <div style={styles.barberosGrid}>
                    {barberos.map((b) => {
                      const isSelected = selectedBarbero?.id === b.id;
                      return (
                        <div
                          key={b.id}
                          onClick={() => setSelectedBarbero(b)}
                          style={{
                            ...styles.barberoCard,
                            ...(isSelected ? styles.barberoCardActive : {}),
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
                              <User size={20} color="#2563eb" />
                            )}
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={styles.barberoName}>{b.nombre_completo}</div>
                            <div style={styles.barberoRole}>
                              {b.rol === 'OWNER' ? 'Master Barber' : 'Barbero Profesional'}
                            </div>
                          </div>

                          <div
                            style={{
                              ...styles.radioDot,
                              ...(isSelected ? styles.radioDotActive : {}),
                            }}
                          >
                            {isSelected && <Check size={12} color="#ffffff" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* ACCIÓN PANTALLA 1: CONTINUAR AL SIGUIENTE PASO */}
                <div style={styles.submitFooterBox}>
                  <button
                    type="button"
                    disabled={!canContinueStep1}
                    onClick={handleGoToStep2}
                    style={{
                      ...styles.btnSubmitFinal,
                      ...(!canContinueStep1 ? styles.btnDisabled : {}),
                    }}
                  >
                    <span>Continuar al Siguiente Paso</span>
                    <ArrowRight size={19} />
                  </button>
                </div>
              </>
            )}

            {/* ================================================================= */}
            {/* PANTALLA 2: FECHA, HORARIO Y DATOS DE CONTACTO                    */}
            {/* ================================================================= */}
            {currentStep === 2 && (
              <>
                {/* BOTÓN SECUNDARIO DISCRETO PARA VOLVER AL PASO 1 SIN PERDER DATOS */}
                <div style={styles.step2TopNavRow}>
                  <button
                    type="button"
                    onClick={handleBackToStep1}
                    style={styles.btnBackStep}
                  >
                    <span>← Volver a elegir barbero</span>
                  </button>

                  {selectedServicio && selectedBarbero && (
                    <div style={styles.step2MiniContext}>
                      <span>{selectedServicio.nombre}</span>
                      <span>&bull;</span>
                      <strong style={{ color: '#2563eb' }}>{selectedBarbero.nombre_completo}</strong>
                    </div>
                  )}
                </div>

                {/* BLOQUE 3: SELECTOR DE FECHA Y BLOQUES DE HORAS LIBRES */}
                <section style={styles.stepCard}>
                  <div style={styles.stepHeaderRow}>
                    <div style={styles.stepTitleGroup}>
                      <span style={styles.stepNumber}>3</span>
                      <div>
                        <h2 style={styles.stepTitle}>Fecha y Horario Disponible</h2>
                        <p style={styles.stepDesc}>
                          Selecciona el día y uno de los bloques libres en tiempo real
                        </p>
                      </div>
                    </div>
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.inputLabel}>
                      <Calendar size={14} color="#2563eb" />
                      <span>Fecha de la Cita *</span>
                    </label>
                    <input
                      type="date"
                      required
                      min={todayStr}
                      value={fecha}
                      onChange={(e) => setFecha(e.target.value)}
                      className="booking-input"
                      style={styles.darkInput}
                    />
                  </div>

                  <div style={{ ...styles.fieldGroup, marginTop: 16 }}>
                    <label style={styles.inputLabel}>
                      <Clock size={14} color="#2563eb" />
                      <span>Bloques de Hora Libres *</span>
                    </label>

                    {loadingHoras ? (
                      <div style={styles.loadingSlotsBox}>
                        <Loader2 size={18} className="spinning" color="#2563eb" />
                        <span style={{ fontSize: 13.5, color: '#94a3b8' }}>
                          Verificando horarios libres del barbero...
                        </span>
                      </div>
                    ) : horasDisponibles.length === 0 ? (
                      <div style={styles.noSlotsBox}>
                        <AlertCircle size={18} color="#f59e0b" style={{ flexShrink: 0 }} />
                        <span>
                          No hay bloques disponibles para esta fecha. Selecciona otro día o barbero.
                        </span>
                      </div>
                    ) : (
                      <div style={styles.slotsGrid}>
                        {horasDisponibles.map((hora) => {
                          const isSelected = selectedHora === hora;
                          return (
                            <button
                              key={hora}
                              type="button"
                              onClick={() => setSelectedHora(hora)}
                              style={{
                                ...styles.slotButton,
                                ...(isSelected ? styles.slotButtonActive : {}),
                              }}
                            >
                              {hora}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>

                {/* BLOQUE 4: FORMULARIO DE CONTACTO SIMPLIFICADO */}
                <section style={styles.stepCard}>
                  <div style={styles.stepHeaderRow}>
                    <div style={styles.stepTitleGroup}>
                      <span style={styles.stepNumber}>4</span>
                      <div>
                        <h2 style={styles.stepTitle}>Tus Datos de Contacto</h2>
                        <p style={styles.stepDesc}>
                          Enviaremos tu enlace de confirmación al correo ingresado
                        </p>
                      </div>
                    </div>
                  </div>

                  <div style={styles.contactFieldsStack}>
                    {/* Fila 1: Nombre completo (Ancho completo) */}
                    <div style={styles.fieldGroup}>
                      <label style={styles.inputLabel}>Nombre Completo *</label>
                      <input
                        type="text"
                        required
                        placeholder="Ingresa tu nombre completo"
                        value={clienteNombre}
                        onChange={(e) => setClienteNombre(e.target.value)}
                        className="booking-input"
                        style={styles.darkInput}
                      />
                    </div>

                    {/* Fila 2: Correo electrónico (Ancho completo) */}
                    <div style={styles.fieldGroup}>
                      <label style={styles.inputLabel}>Correo Electrónico *</label>
                      <input
                        type="email"
                        required
                        placeholder="tucorreo@ejemplo.com"
                        value={clienteCorreo}
                        onChange={(e) => setClienteCorreo(e.target.value)}
                        className="booking-input"
                        style={styles.darkInput}
                      />
                    </div>

                    {/* Fila 3: Teléfono celular (Ancho completo con selector de país a la izquierda e input a la derecha) */}
                    <div style={styles.fieldGroup}>
                      <label style={styles.inputLabel}>Teléfono celular *</label>
                      <div style={styles.phoneInputRow}>
                        <select
                          aria-label="Indicativo de país"
                          value={codigoPais}
                          onChange={(e) => setCodigoPais(e.target.value)}
                          className="booking-input"
                          style={styles.countrySelect}
                        >
                          {CODIGOS_PAIS.map((item) => (
                            <option key={item.codigo} value={item.codigo}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]{10}"
                          maxLength={10}
                          required
                          placeholder="3001234567"
                          value={clienteTelefono}
                          onChange={(e) =>
                            setClienteTelefono(e.target.value.replace(/\D/g, '').slice(0, 10))
                          }
                          className="booking-input"
                          style={{ ...styles.darkInput, flex: 1, minWidth: 0 }}
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* ACCIÓN FINAL PANTALLA 2: CONFIRMAR SOLICITUD DE CITA */}
                <div style={styles.submitFooterBox}>
                  <button
                    type="submit"
                    disabled={submitting || !selectedServicio || !selectedBarbero || !selectedHora}
                    style={{
                      ...styles.btnSubmitFinal,
                      ...(submitting || !selectedHora ? styles.btnDisabled : {}),
                    }}
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={20} className="spinning" />
                        <span>Procesando Solicitud...</span>
                      </>
                    ) : (
                      <>
                        <Send size={19} />
                        <span>Confirmar Solicitud de Cita</span>
                      </>
                    )}
                  </button>

                  <p style={styles.disclaimerText}>
                    Al confirmar, tu cita quedará en estado <strong>PENDIENTE</strong> y recibirás un
                    correo automático en tu correo para validarla.
                  </p>
                </div>
              </>
            )}
          </form>
        )}
      </main>

      {/* ==================================================== */}
      {/* FOOTER DINÁMICO CON IDENTIDAD DEL TENANT             */}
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
              <div style={{ fontWeight: 700, color: '#0f172a', fontSize: 14.5 }}>
                {tenant?.nombre_comercial}
              </div>
              {tenant?.direccion && (
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {tenant.direccion} {tenant.telefono ? `• ${tenant.telefono}` : ''}
                </div>
              )}
            </div>
          </div>

          <div style={styles.footerCopy}>
            &copy; {new Date().getFullYear()} <strong>{tenant?.nombre_comercial}</strong>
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
    borderRadius: 14,
    padding: '40px 32px',
    maxWidth: 420,
    textAlign: 'center',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
  },
  topHeader: {
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    position: 'sticky',
    top: 0,
    zIndex: 40,
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
  },
  topHeaderInner: {
    maxWidth: 680,
    margin: '0 auto',
    padding: '14px 20px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  backButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    color: '#334155',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    padding: '8px 14px',
    fontSize: 13.5,
    fontWeight: 600,
    textDecoration: 'none',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
  },
  tenantMiniBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  miniLogoBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  miniLogoImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  miniLogoInitials: {
    fontSize: 13,
    fontWeight: 800,
    color: '#2563eb',
  },
  miniBrandName: {
    fontSize: 14,
    fontWeight: 700,
    color: '#0f172a',
  },
  flowContainer: {
    maxWidth: 680,
    width: '100%',
    margin: '0 auto',
    padding: '32px 18px 64px',
    flex: 1,
  },
  pageHeadingBox: {
    marginBottom: 6,
  },
  stepperIndicatorRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  stepBadgePill: {
    fontSize: 12,
    fontWeight: 600,
    padding: '6px 14px',
    borderRadius: 999,
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    color: '#64748b',
  },
  stepBadgePillActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
    color: '#2563eb',
    fontWeight: 700,
  },
  stepBadgePillDone: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
    color: '#16a34a',
  },
  flowTitle: {
    fontSize: 'clamp(1.5rem, 3.5vw, 1.85rem)',
    fontWeight: 800,
    color: '#0f172a',
    margin: 0,
    letterSpacing: '-0.02em',
  },
  flowSubtitle: {
    fontSize: 14,
    color: '#64748b',
    margin: '6px 0 0',
    lineHeight: 1.5,
  },
  step2TopNavRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  btnBackStep: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    color: '#2563eb',
    border: '1px solid #bfdbfe',
    borderRadius: 8,
    padding: '8px 14px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  step2MiniContext: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12.5,
    color: '#334155',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: 999,
    padding: '6px 14px',
  },
  stepsStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  stepCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 14,
    padding: '24px 22px',
    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.04)',
  },
  stepHeaderRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  stepTitleGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: 13.5,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
  },
  stepTitle: {
    fontSize: 16.5,
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  stepDesc: {
    fontSize: 13,
    color: '#64748b',
    margin: '2px 0 0',
  },
  btnChangeService: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    border: '1px solid #bfdbfe',
    borderRadius: 8,
    padding: '7px 12px',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  selectedServiceSummary: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#f8faff',
    border: '1.5px solid #2563eb',
    borderRadius: 10,
    padding: '14px 16px',
  },
  serviceThumbBox: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  serviceThumbImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  summaryServiceName: {
    fontSize: 15.5,
    fontWeight: 700,
    color: '#0f172a',
  },
  summaryServiceMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 3,
  },
  summaryServicePrice: {
    fontSize: 16,
    fontWeight: 800,
    color: '#2563eb',
    whiteSpace: 'nowrap',
  },
  serviceSelectorList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  serviceOptionItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: '12px 14px',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  serviceOptionItemActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#2563eb',
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#2563eb',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  barberosGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
    gap: 10,
  },
  barberoCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 14px',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  barberoCardActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#2563eb',
    boxShadow: '0 0 0 1px #2563eb',
  },
  barberoAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  barberoName: {
    fontSize: 14.5,
    fontWeight: 700,
    color: '#0f172a',
  },
  barberoRole: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  radioDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    border: '2px solid #cbd5e1',
    backgroundColor: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioDotActive: {
    borderColor: '#2563eb',
    backgroundColor: '#2563eb',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 7,
    flex: 1,
  },
  inputLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    fontWeight: 600,
    color: '#334155',
  },
  darkInput: {
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    padding: '12px 14px',
    color: '#0f172a',
    fontSize: 14.5,
    width: '100%',
    boxSizing: 'border-box',
    outline: 'none',
  },
  phoneInputRow: {
    display: 'flex',
    alignItems: 'stretch',
    gap: 8,
    width: '100%',
  },
  countrySelect: {
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    padding: '12px 10px',
    color: '#0f172a',
    fontSize: 14,
    fontWeight: 600,
    width: 112,
    flexShrink: 0,
    boxSizing: 'border-box',
    outline: 'none',
    cursor: 'pointer',
  },
  loadingSlotsBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '14px 16px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: 8,
  },
  noSlotsBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '14px 16px',
    backgroundColor: '#fffbeb',
    border: '1px solid #fde68a',
    borderRadius: 8,
    fontSize: 13,
    color: '#b45309',
  },
  slotsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))',
    gap: 10,
  },
  slotButton: {
    padding: '11px 8px',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    color: '#1e293b',
    fontSize: 13.5,
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'center',
  },
  slotButtonActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
    color: '#ffffff',
    fontWeight: 700,
    boxShadow: '0 2px 8px rgba(37, 99, 235, 0.3)',
  },
  contactFieldsStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  twoColumnsMobileStack: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 14,
  },
  submitFooterBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    marginTop: 6,
  },
  btnSubmitFinal: {
    width: '100%',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 8,
    padding: '15px 22px',
    fontSize: 15.5,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
    transition: 'background-color 0.15s ease',
  },
  btnDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
    boxShadow: 'none',
  },
  disclaimerText: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    margin: 0,
    lineHeight: 1.5,
  },
  alertError: {
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#b91c1c',
    padding: '12px 16px',
    borderRadius: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    fontSize: 13.5,
  },
  successCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 14,
    padding: '40px 28px',
    textAlign: 'center',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
  },
  successIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#dcfce7',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 16px',
  },
  successTitle: {
    fontSize: 22,
    fontWeight: 800,
    color: '#0f172a',
    margin: '0 0 10px',
  },
  statusPill: {
    display: 'inline-block',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#1d4ed8',
    padding: '6px 14px',
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    marginBottom: 16,
  },
  successDesc: {
    fontSize: 14.5,
    color: '#475569',
    lineHeight: 1.6,
    margin: '0 auto 22px',
  },
  resumenBox: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: 10,
    padding: '18px 20px',
    textAlign: 'left',
    marginBottom: 22,
  },
  resumenTitle: {
    fontSize: 12.5,
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    margin: '0 0 12px',
  },
  resumenItem: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '8px 0',
    borderBottom: '1px solid #e2e8f0',
    fontSize: 14,
  },
  resumenLabel: {
    color: '#64748b',
  },
  resumenVal: {
    color: '#0f172a',
    fontWeight: 600,
  },
  noticeBox: {
    display: 'flex',
    gap: 12,
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: 8,
    padding: '14px 16px',
    textAlign: 'left',
    marginBottom: 24,
  },
  btnPrimary: {
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 8,
    padding: '13px 24px',
    fontSize: 14.5,
    fontWeight: 700,
    cursor: 'pointer',
    width: '100%',
    boxShadow: '0 2px 8px rgba(37, 99, 235, 0.3)',
  },
  btnSecondary: {
    display: 'inline-block',
    backgroundColor: '#ffffff',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    padding: '10px 20px',
    fontSize: 14,
    textDecoration: 'none',
  },
  footer: {
    borderTop: '1px solid #e2e8f0',
    backgroundColor: '#ffffff',
    padding: '24px 20px',
  },
  footerInner: {
    maxWidth: 680,
    margin: '0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 14,
  },
  footerBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  footerLogoBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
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
    fontSize: 12.5,
    color: '#64748b',
  },
};

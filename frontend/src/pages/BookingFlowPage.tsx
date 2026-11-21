import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import { hoyEnBogota } from '../utils/fecha';
import { Tenant, Servicio, Usuario, Sede } from '../types';
import { useRubroConfig } from '../utils/rubro';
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
  Scissors,
  Search,
  Sparkles,
  Image as ImageIcon,
  MapPin,
  Building2,
  Phone,
} from 'lucide-react';

interface BookingLocationState {
  servicioId?: string;
  servicioNombre?: string;
  servicio?: Servicio;
  sedeId?: string;
  sede?: Sede;
}

type WizardStep = 0 | 1 | 2 | 3 | 4;

const WIZARD_STEPS: { step: WizardStep; title: string; shortLabel: string; subtitle: string }[] = [
  {
    step: 1,
    title: 'Selecciona tu Servicio',
    shortLabel: 'Servicio',
    subtitle: 'Elige el servicio o tratamiento que deseas agendar hoy',
  },
  {
    step: 2,
    title: 'Selecciona tu Especialista',
    shortLabel: 'Especialista',
    subtitle: 'Elige al profesional que atenderá tu turno',
  },
  {
    step: 3,
    title: 'Fecha y Hora Disponible',
    shortLabel: 'Horario',
    subtitle: 'Selecciona el día y uno de los turnos libres en tiempo real',
  },
  {
    step: 4,
    title: 'Tus Datos de Contacto',
    shortLabel: 'Contacto',
    subtitle: 'Enviaremos tu enlace de confirmación al correo ingresado',
  },
];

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

function formatFechaLegible(fechaISO: string): string {
  if (!fechaISO) return '';
  const [y, m, d] = fechaISO.split('-').map(Number);
  if (!y || !m || !d) return fechaISO;
  const date = new Date(y, m - 1, d);
  const formatted = new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export const BookingFlowPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const routeState = (location.state as BookingLocationState | null) || null;

  // Control del Wizard de 4 pasos
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);

  // Estados de datos del negocio
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const { rubro } = useRubroConfig(tenant?.id, tenant);
  const profSing = rubro.profesionalSingular || 'Especialista';
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [selectedSede, setSelectedSede] = useState<Sede | null>(null);
  const [pausasBloqueos, setPausasBloqueos] = useState<
    { barbero_id: string; fecha: string; hora_inicio: string; hora_fin: string; motivo?: string }[]
  >([]);

  // Paso 1: Servicio seleccionado + filtros rápidos
  const [selectedServicio, setSelectedServicio] = useState<Servicio | null>(
    routeState?.servicio || null
  );
  const [serviceSearch, setServiceSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('TODOS');

  // Paso 2: Barbero seleccionado
  const [selectedBarbero, setSelectedBarbero] = useState<Usuario | null>(null);

  // Paso 3: Fecha y bloque horario
  const todayStr = hoyEnBogota();
  const [fecha, setFecha] = useState<string>(todayStr);
  const [horasDisponibles, setHorasDisponibles] = useState<string[]>([]);
  const [loadingHoras, setLoadingHoras] = useState(false);
  const [selectedHora, setSelectedHora] = useState<string | null>(null);

  // Paso 4: Datos de contacto (+57 Colombia por defecto)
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
        const listaSedes: Sede[] = (data.sedes || []).filter((s) => s.estado === 'ACTIVO');
        setServicios(listaServicios);
        setBarberos(listaBarberos);
        setSedes(listaSedes);
        if (listaSedes.length > 0) {
          const preSelected = routeState?.sedeId
            ? listaSedes.find((s) => String(s.id) === String(routeState.sedeId))
            : null;
          const principal = preSelected || listaSedes.find((s) => s.es_principal) || listaSedes[0];
          setSelectedSede(principal);
        }
        setPausasBloqueos(data.pausas_bloqueos || []);

        if (listaServicios.length === 0) {
          navigate(`/${slug}`, { replace: true });
          return;
        }

        // Si solo hay 1 barbero activo en la barbería, preseleccionarlo para agilizar
        if (listaBarberos.length === 1) {
          setSelectedBarbero(listaBarberos[0]);
        }

        const stateServiceId = routeState?.servicioId || routeState?.servicio?.id;
        if (stateServiceId) {
          const foundService =
            listaServicios.find((s) => String(s.id) === String(stateServiceId)) ||
            listaServicios[0] ||
            null;
          setSelectedServicio(foundService);
        } else {
          setSelectedServicio(listaServicios[0] || null);
        }

        // Si el negocio cuenta con múltiples sedes activas y el usuario no eligió sede previa, comenzar en el selector
        if (listaSedes.length > 1 && !routeState?.sedeId) {
          setCurrentStep(0);
        } else if (stateServiceId) {
          // Si ya eligió el servicio desde el catálogo, ir directamente a selección de Especialista
          setCurrentStep(2);
        } else {
          setCurrentStep(1);
        }
      })
      .catch((err) => {
        setErrorMsg(err.message || 'No fue posible cargar la información de agendamiento.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [slug]);

  // 2. Consultar disponibilidad de horarios al cambiar barbero, fecha o servicio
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
  }, [slug, selectedBarbero, fecha, selectedServicio, pausasBloqueos]);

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

  const categoriasServicio = useMemo(() => {
    return [
      'TODOS',
      ...Array.from(
        new Set(servicios.map((s) => s.categoria).filter((c): c is string => Boolean(c)))
      ),
    ];
  }, [servicios]);

  const serviciosFiltrados = useMemo(() => {
    return servicios.filter((s) => {
      const matchCat = selectedCategory === 'TODOS' || s.categoria === selectedCategory;
      const matchQuery =
        !serviceSearch.trim() ||
        s.nombre.toLowerCase().includes(serviceSearch.toLowerCase()) ||
        (s.categoria && s.categoria.toLowerCase().includes(serviceSearch.toLowerCase()));
      return matchCat && matchQuery;
    });
  }, [servicios, selectedCategory, serviceSearch]);

  const hasMultipleSedes = sedes.length > 1;

  const wizardSteps = useMemo(() => {
    if (hasMultipleSedes) {
      return [
        {
          step: 0 as WizardStep,
          title: 'Selecciona tu Sucursal',
          shortLabel: 'Sucursal',
          subtitle: 'Elige la sede o sucursal donde deseas recibir tu atención',
        },
        ...WIZARD_STEPS,
      ];
    }
    return WIZARD_STEPS;
  }, [hasMultipleSedes]);

  const canAdvanceFromStep = (step: WizardStep): boolean => {
    if (step === 0) return Boolean(selectedSede);
    if (step === 1) return Boolean(selectedServicio);
    if (step === 2) return Boolean(selectedServicio && selectedBarbero);
    if (step === 3) return Boolean(selectedServicio && selectedBarbero && fecha && selectedHora);
    return true;
  };

  const isStepUnlocked = (target: WizardStep): boolean => {
    if (target === 0) return true;
    if (target === 1) return !hasMultipleSedes || Boolean(selectedSede);
    if (target === 2) return Boolean(selectedServicio) && (!hasMultipleSedes || Boolean(selectedSede));
    if (target === 3) return Boolean(selectedServicio && selectedBarbero);
    if (target === 4) return Boolean(selectedServicio && selectedBarbero && fecha && selectedHora);
    return false;
  };

  const goToStep = (target: WizardStep) => {
    if (!isStepUnlocked(target)) return;
    setErrorMsg(null);
    setCurrentStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextStep = () => {
    if (!canAdvanceFromStep(currentStep)) return;
    if (currentStep === 0) {
      goToStep(1);
    } else if (currentStep < 4) {
      goToStep((currentStep + 1) as WizardStep);
    }
  };

  const handlePrevStep = () => {
    if (currentStep === 1 && hasMultipleSedes) {
      goToStep(0);
    } else if (currentStep > 1) {
      goToStep((currentStep - 1) as WizardStep);
    }
  };

  const handleSelectService = (srv: Servicio) => {
    setSelectedServicio(srv);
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

  const handleConfirmarSolicitud = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !selectedServicio || !selectedBarbero || !fecha || !selectedHora) {
      setErrorMsg(`Por favor completa la selección de servicio, ${profSing.toLowerCase()}, fecha y bloque horario.`);
      return;
    }

    const soloDigitos = clienteTelefono.replace(/\D/g, '');
    if (!clienteNombre.trim() || !soloDigitos || !clienteCorreo.trim()) {
      setErrorMsg('Por favor ingresa tu nombre completo, correo electrónico y teléfono celular.');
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
        sede_id: selectedSede?.id,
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
        <Loader2 size={42} className="spinning" color="#2563eb" />
        <p style={{ marginTop: 14, color: '#64748b', fontSize: 15 }}>
          Preparando asistente de reserva...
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

  const activeStepMeta = wizardSteps.find((s) => s.step === currentStep) || wizardSteps[0];
  const activeStepIndex = wizardSteps.findIndex((s) => s.step === currentStep);
  const currentStepNumber = activeStepIndex >= 0 ? activeStepIndex + 1 : 1;
  const totalSteps = wizardSteps.length;
  const progressPercent = (currentStepNumber / totalSteps) * 100;

  return (
    <div style={styles.page}>
      {/* ==================================================== */}
      {/* BARRA SUPERIOR COMPACTA CON IDENTIDAD DEL TENANT     */}
      {/* ==================================================== */}
      <header style={styles.topHeader}>
        <div style={styles.topHeaderInner}>
          <Link to={`/${slug}`} style={styles.backButton}>
            <ArrowLeft size={16} />
            <span>Catálogo</span>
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
      {/* CONTENEDOR CENTRAL CONTROLADO (WIZARD DE 4 PASOS)    */}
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
              {(bookingSuccess.sede_nombre || selectedSede) && (
                <div style={styles.resumenItem}>
                  <span style={styles.resumenLabel}>Sede:</span>
                  <span style={{ ...styles.resumenVal, color: '#2563eb' }}>
                    {bookingSuccess.sede_nombre || selectedSede?.nombre}
                    {selectedSede?.direccion ? ` (${selectedSede.direccion})` : ''}
                  </span>
                </div>
              )}
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>Servicio:</span>
                <span style={styles.resumenVal}>{bookingSuccess.servicio_nombre}</span>
              </div>
              <div style={styles.resumenItem}>
                <span style={styles.resumenLabel}>{profSing}:</span>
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
                <em>"Confirmar Mi Cita Ahora"</em> para asegurar tu turno en la agenda del {profSing.toLowerCase()}.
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
            {/* ================================================================= */}
            {/* INDICADOR DE PROGRESO DEL WIZARD (PASO X DE 4 + BARRA + PESTAÑAS) */}
            {/* ================================================================= */}
            <div style={styles.wizardProgressCard}>
              <div style={styles.wizardProgressTopRow}>
                <span style={styles.stepCounterBadge}>
                  Paso {currentStepNumber} de {totalSteps}
                </span>
                <span style={styles.stepProgressPercent}>
                  {Math.round(progressPercent)}% completado
                </span>
              </div>

              {/* Barra visual de progreso */}
              <div style={styles.progressBarTrack}>
                <div
                  style={{
                    ...styles.progressBarFill,
                    width: `${progressPercent}%`,
                  }}
                />
              </div>

              {/* Pestañas compactas dinámicas */}
              <div style={styles.wizardTabsGrid}>
                {wizardSteps.map((item, idx) => {
                  const isActive = currentStep === item.step;
                  const isCompleted = currentStep > item.step;
                  const unlocked = isStepUnlocked(item.step);
                  return (
                    <button
                      key={item.step}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => goToStep(item.step)}
                      style={{
                        ...styles.wizardTabBtn,
                        ...(isActive ? styles.wizardTabBtnActive : {}),
                        ...(isCompleted ? styles.wizardTabBtnDone : {}),
                        ...(!unlocked ? styles.wizardTabBtnLocked : {}),
                      }}
                    >
                      <span
                        style={{
                          ...styles.wizardTabCircle,
                          ...(isActive ? styles.wizardTabCircleActive : {}),
                          ...(isCompleted ? styles.wizardTabCircleDone : {}),
                        }}
                      >
                        {isCompleted ? <Check size={12} /> : idx + 1}
                      </span>
                      <span style={styles.wizardTabLabel}>{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Resumen compacto interactivo de las selecciones acumuladas */}
              {(selectedServicio || selectedBarbero || selectedHora || (selectedSede && hasMultipleSedes)) && (
                <div style={styles.liveSummaryStrip}>
                  {selectedSede && hasMultipleSedes && (
                    <button
                      type="button"
                      onClick={() => goToStep(0)}
                      style={styles.summaryChipBtn}
                      title="Cambiar sucursal"
                    >
                      <MapPin size={12} color="#2563eb" />
                      <span>{selectedSede.nombre}</span>
                    </button>
                  )}
                  {selectedServicio && (
                    <button
                      type="button"
                      onClick={() => goToStep(1)}
                      style={styles.summaryChipBtn}
                      title="Cambiar servicio"
                    >
                      <Scissors size={12} color="#2563eb" />
                      <span>{selectedServicio.nombre}</span>
                    </button>
                  )}
                  {selectedBarbero && (
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      style={styles.summaryChipBtn}
                      title="Cambiar barbero"
                    >
                      <User size={12} color="#2563eb" />
                      <span>{selectedBarbero.nombre_completo}</span>
                    </button>
                  )}
                  {selectedHora && currentStep >= 3 && (
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      style={styles.summaryChipBtn}
                      title="Cambiar fecha y hora"
                    >
                      <Calendar size={12} color="#2563eb" />
                      <span>
                        {fecha} &bull; {selectedHora}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {errorMsg && (
              <div style={styles.alertError}>
                <AlertCircle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* ================================================================= */}
            {/* PASO 0: SELECCIÓN PREVIA DE SUCURSAL (MULTI-SEDE)                 */}
            {/* ================================================================= */}
            {currentStep === 0 && hasMultipleSedes && (
              <section style={styles.stepCard}>
                <div style={styles.stepHeaderRow}>
                  <div style={styles.stepTitleGroup}>
                    <span style={styles.stepNumber}>1</span>
                    <div>
                      <h1 style={styles.stepTitle}>Selecciona tu Sucursal</h1>
                      <p style={styles.stepDesc}>
                        Elige la sede o sucursal donde deseas recibir tu atención antes de continuar
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                    gap: '0.85rem',
                    marginTop: '0.75rem',
                  }}
                >
                  {sedes.map((s) => {
                    const isSelected = selectedSede?.id === s.id;
                    return (
                      <div
                        key={s.id}
                        onClick={() => setSelectedSede(s)}
                        style={{
                          padding: '1.15rem 1.25rem',
                          borderRadius: '12px',
                          border: `2px solid ${isSelected ? '#2563eb' : '#e2e8f0'}`,
                          backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          boxShadow: isSelected
                            ? '0 4px 12px rgba(37, 99, 235, 0.12)'
                            : '0 1px 3px rgba(0,0,0,0.04)',
                          transition: 'all 0.18s ease',
                        }}
                      >
                        <div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              marginBottom: '0.5rem',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                              <div
                                style={{
                                  width: 36,
                                  height: 36,
                                  borderRadius: '8px',
                                  backgroundColor: isSelected ? '#dbeafe' : '#f1f5f9',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <Building2 size={18} color={isSelected ? '#2563eb' : '#64748b'} />
                              </div>
                              <div>
                                <div
                                  style={{
                                    fontWeight: 700,
                                    fontSize: '0.96rem',
                                    color: isSelected ? '#1d4ed8' : '#0f172a',
                                  }}
                                >
                                  {s.nombre}
                                </div>
                                {s.ciudad && (
                                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                    {s.ciudad}
                                  </div>
                                )}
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

                          {s.imagen_url && (
                            <div style={{ height: 90, borderRadius: '6px', overflow: 'hidden', marginBottom: '0.4rem' }}>
                              <img src={s.imagen_url} alt={s.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                          )}

                          {s.descripcion && (
                            <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.35rem', lineHeight: 1.35 }}>
                              {s.descripcion}
                            </div>
                          )}

                          {s.direccion && (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                fontSize: '0.82rem',
                                color: '#475569',
                                marginTop: '0.35rem',
                              }}
                            >
                              <MapPin size={14} color="#64748b" style={{ flexShrink: 0 }} />
                              <span>{s.direccion}</span>
                            </div>
                          )}
                          {s.telefono && (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                fontSize: '0.8rem',
                                color: '#64748b',
                                marginTop: '0.2rem',
                              }}
                            >
                              <Phone size={13} color="#64748b" style={{ flexShrink: 0 }} />
                              <span>{s.telefono}</span>
                            </div>
                          )}
                        </div>

                        {s.es_principal && (
                          <span
                            style={{
                              alignSelf: 'flex-start',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.15rem 0.5rem',
                              borderRadius: '4px',
                              backgroundColor: '#dbeafe',
                              color: '#1e40af',
                            }}
                          >
                            Sede Principal
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ================================================================= */}
            {/* PASO 1: SELECCIÓN RÁPIDA DE SERVICIO                              */}
            {/* ================================================================= */}
            {currentStep === 1 && (
              <section style={styles.stepCard}>
                <div style={styles.stepHeaderRow}>
                  <div style={styles.stepTitleGroup}>
                    <span style={styles.stepNumber}>{hasMultipleSedes ? 2 : 1}</span>
                    <div>
                      <h1 style={styles.stepTitle}>{activeStepMeta.title}</h1>
                      <p style={styles.stepDesc}>{activeStepMeta.subtitle}</p>
                    </div>
                  </div>
                </div>

                {/* Si es multi-sede, pill recordatorio de la sucursal activa con enlace para cambiar */}
                {hasMultipleSedes && selectedSede && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '1rem',
                      padding: '0.65rem 0.95rem',
                      borderRadius: '10px',
                      backgroundColor: '#eff6ff',
                      border: '1px solid #bfdbfe',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        fontSize: '0.84rem',
                        color: '#1e40af',
                      }}
                    >
                      <MapPin size={15} color="#2563eb" />
                      <span>
                        Sede seleccionada: <strong>{selectedSede.nombre}</strong>
                        {selectedSede.direccion ? ` (${selectedSede.direccion})` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToStep(0)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#2563eb',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      Cambiar Sede
                    </button>
                  </div>
                )}

                {/* Buscador rápido y filtro de categorías compacto */}
                {servicios.length > 3 && (
                  <div style={styles.step1FilterWrap}>
                    <div style={styles.searchBoxCompact}>
                      <Search size={16} color="#94a3b8" style={styles.searchBoxIcon} />
                      <input
                        type="text"
                        placeholder="Buscar corte o servicio..."
                        value={serviceSearch}
                        onChange={(e) => setServiceSearch(e.target.value)}
                        style={styles.searchBoxInput}
                      />
                    </div>

                    {categoriasServicio.length > 2 && (
                      <div style={styles.categoryPillsScroll}>
                        {categoriasServicio.map((cat) => {
                          const active = selectedCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setSelectedCategory(cat)}
                              style={{
                                ...styles.categoryChip,
                                ...(active ? styles.categoryChipActive : {}),
                              }}
                            >
                              {cat === 'TODOS' ? 'Todos' : cat}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div style={styles.serviceSelectorList}>
                  {serviciosFiltrados.map((srv) => {
                    const isCurrent = String(selectedServicio?.id) === String(srv.id);
                    const precio = (srv as any).precio ?? srv.precio_referencial;
                    return (
                      <div
                        key={srv.id}
                        onClick={() => handleSelectService(srv)}
                        style={{
                          ...styles.serviceOptionItem,
                          ...(isCurrent ? styles.serviceOptionItemActive : {}),
                        }}
                      >
                        <div style={styles.serviceThumbBox}>
                          {srv.imagen_url ? (
                            <img
                              src={srv.imagen_url}
                              alt={srv.nombre}
                              style={styles.serviceThumbImg}
                            />
                          ) : (
                            <ImageIcon size={22} color="#2563eb" />
                          )}
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, color: '#0f172a', fontSize: 15 }}>
                              {srv.nombre}
                            </span>
                            {srv.popular && (
                              <span style={styles.popularMiniBadge}>
                                <Sparkles size={10} /> Popular
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 3 }}>
                            <span>{srv.categoria || 'Servicio'}</span>
                            <span> &bull; </span>
                            <span>{srv.duracion_minutos} min</span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={styles.summaryServicePrice}>{formatPrecioCOP(precio)}</div>
                          <div
                            style={{
                              ...styles.radioDot,
                              ...(isCurrent ? styles.radioDotActive : {}),
                            }}
                          >
                            {isCurrent && <Check size={12} color="#ffffff" />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ================================================================= */}
            {/* PASO 2 DE 4: SELECCIÓN DE BARBERO                                 */}
            {/* ================================================================= */}
            {currentStep === 2 && (
              <section style={styles.stepCard}>
                <div style={styles.stepHeaderRow}>
                  <div style={styles.stepTitleGroup}>
                    <span style={styles.stepNumber}>2</span>
                    <div>
                      <h1 style={styles.stepTitle}>{activeStepMeta.title}</h1>
                      <p style={styles.stepDesc}>{activeStepMeta.subtitle}</p>
                    </div>
                  </div>
                </div>

                <div style={styles.barberosGrid}>
                  {(() => {
                    const barberosFiltrados = barberos.filter((b) => {
                      if (!selectedSede) return true;
                      if (b.sede_id) return String(b.sede_id) === String(selectedSede.id);
                      return true;
                    });
                    const listaParaMostrar = barberosFiltrados.length > 0 ? barberosFiltrados : barberos;

                    return listaParaMostrar.map((b) => {
                      const isSelected = String(selectedBarbero?.id) === String(b.id);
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
                              {b.rol === 'OWNER' ? `${profSing} Principal` : `${profSing} Profesional`}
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
                    });
                  })()}
                </div>
              </section>
            )}

            {/* ================================================================= */}
            {/* PASO 3 DE 4: ELECCIÓN DE FECHA Y HORA (SLOT DE DISPONIBILIDAD)    */}
            {/* ================================================================= */}
            {currentStep === 3 && (
              <section style={styles.stepCard}>
                <div style={styles.stepHeaderRow}>
                  <div style={styles.stepTitleGroup}>
                    <span style={styles.stepNumber}>3</span>
                    <div>
                      <h1 style={styles.stepTitle}>{activeStepMeta.title}</h1>
                      <p style={styles.stepDesc}>{activeStepMeta.subtitle}</p>
                    </div>
                  </div>
                </div>

                {/* Selector de Fecha Limpio y Sincronizado */}
                <div style={styles.fieldGroup}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <label style={styles.inputLabel}>
                      <Calendar size={14} color="#2563eb" />
                      <span>Fecha de la Cita *</span>
                    </label>
                    {fecha && (
                      <span style={styles.friendlyDateBadge}>
                        {formatFechaLegible(fecha)}
                      </span>
                    )}
                  </div>

                  <input
                    type="date"
                    required
                    min={todayStr}
                    value={fecha}
                    onChange={(e) => {
                      const newDate = e.target.value;
                      setFecha(newDate);
                      setSelectedHora(null);
                    }}
                    className="booking-input"
                    style={styles.darkInput}
                  />
                </div>

                <div style={{ ...styles.fieldGroup, marginTop: 18 }}>
                  <label style={styles.inputLabel}>
                    <Clock size={14} color="#2563eb" />
                    <span>Bloques de Hora Libres *</span>
                  </label>

                  {loadingHoras ? (
                    <div style={styles.loadingSlotsBox}>
                      <Loader2 size={18} className="spinning" color="#2563eb" />
                      <span style={{ fontSize: 13.5, color: '#64748b' }}>
                        Verificando horarios libres del {profSing.toLowerCase()}...
                      </span>
                    </div>
                  ) : horasDisponibles.length === 0 ? (
                    <div style={styles.noSlotsBox}>
                      <AlertCircle size={18} color="#f59e0b" style={{ flexShrink: 0 }} />
                      <span>
                        No hay bloques disponibles para esta fecha. Prueba con otro día o cambia de
                        {' '}{profSing.toLowerCase()}.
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
            )}

            {/* ================================================================= */}
            {/* PASO 4 DE 4: DATOS DE CONTACTO (NOMBRE, CORREO Y TELÉFONO +57)    */}
            {/* ================================================================= */}
            {currentStep === 4 && (
              <section style={styles.stepCard}>
                <div style={styles.stepHeaderRow}>
                  <div style={styles.stepTitleGroup}>
                    <span style={styles.stepNumber}>4</span>
                    <div>
                      <h1 style={styles.stepTitle}>Tus Datos de Contacto</h1>
                      <p style={styles.stepDesc}>
                        Enviaremos tu enlace de confirmación al correo ingresado
                      </p>
                    </div>
                  </div>
                </div>

                <div style={styles.contactFieldsStack}>
                  {selectedSede && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.55rem',
                        padding: '0.75rem 1rem',
                        borderRadius: '10px',
                        backgroundColor: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        fontSize: '0.84rem',
                        color: '#1e40af',
                      }}
                    >
                      <MapPin size={16} color="#2563eb" style={{ flexShrink: 0 }} />
                      <span>
                        Sede de tu cita: <strong>{selectedSede.nombre}</strong>
                        {selectedSede.direccion ? ` • ${selectedSede.direccion}` : ''}
                        {selectedSede.ciudad ? ` (${selectedSede.ciudad})` : ''}
                      </span>
                    </div>
                  )}

                  {/* Fila 1: Nombre completo (100% ancho) */}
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

                  {/* Fila 2: Correo electrónico (100% ancho) */}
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

                  {/* Fila 3: Teléfono celular (Abajo del correo, selector +57 a la izquierda e input a la derecha) */}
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
            )}

            {/* ================================================================= */}
            {/* BARRA DE ACCIÓN FLOTANTE / STICKY PARA NAVEGACIÓN DEL WIZARD      */}
            {/* ================================================================= */}
            <div style={styles.stickyActionDock}>
              {currentStep < 4 ? (
                <div style={styles.wizardNavRow}>
                  {((currentStep > 1) || (currentStep === 1 && hasMultipleSedes)) && (
                    <button
                      type="button"
                      onClick={handlePrevStep}
                      style={styles.btnWizardBack}
                    >
                      <ArrowLeft size={17} />
                      <span>Atrás</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!canAdvanceFromStep(currentStep)}
                    onClick={handleNextStep}
                    style={{
                      ...styles.btnWizardNext,
                      ...(!canAdvanceFromStep(currentStep) ? styles.btnDisabled : {}),
                    }}
                  >
                    <span>
                      {currentStep === 0 && 'Siguiente: Elegir Servicio'}
                      {currentStep === 1 && `Siguiente: Elegir ${profSing}`}
                      {currentStep === 2 && 'Siguiente: Fecha y Hora'}
                      {currentStep === 3 && 'Siguiente: Tus Datos'}
                    </span>
                    <ArrowRight size={18} />
                  </button>
                </div>
              ) : (
                <div style={styles.submitFooterBox}>
                  <div style={styles.step4ActionsRow}>
                    <button
                      type="button"
                      onClick={handlePrevStep}
                      style={styles.btnWizardBack}
                    >
                      <ArrowLeft size={17} />
                      <span>Atrás</span>
                    </button>

                    <button
                      type="submit"
                      disabled={
                        submitting || !selectedServicio || !selectedBarbero || !selectedHora
                      }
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
                  </div>

                  <p style={styles.disclaimerText}>
                    Al confirmar, tu cita quedará en estado <strong>PENDIENTE</strong> y recibirás un
                    correo automático en tu correo para validarla.
                  </p>
                </div>
              )}
            </div>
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
    fontFamily:
      "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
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
    padding: '12px 16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  backButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    color: '#334155',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    padding: '7px 12px',
    fontSize: 13,
    fontWeight: 600,
    textDecoration: 'none',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
  },
  tenantMiniBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
  },
  miniLogoBox: {
    width: 32,
    height: 32,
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
    fontSize: 12.5,
    fontWeight: 800,
    color: '#2563eb',
  },
  miniBrandName: {
    fontSize: 13.5,
    fontWeight: 700,
    color: '#0f172a',
  },
  flowContainer: {
    maxWidth: 680,
    width: '100%',
    margin: '0 auto',
    padding: '18px 16px 40px',
    flex: 1,
    boxSizing: 'border-box',
  },
  stepsStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  wizardProgressCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 14,
    padding: '14px 16px',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  wizardProgressTopRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepCounterBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#2563eb',
    fontSize: 12,
    fontWeight: 800,
    padding: '4px 11px',
    borderRadius: 999,
    letterSpacing: '0.01em',
  },
  stepProgressPercent: {
    fontSize: 12,
    fontWeight: 600,
    color: '#64748b',
  },
  progressBarTrack: {
    width: '100%',
    height: 6,
    backgroundColor: '#e2e8f0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: 999,
    transition: 'width 0.25s ease',
  },
  wizardTabsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 6,
  },
  wizardTabBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '7px 6px',
    borderRadius: 8,
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#64748b',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  wizardTabBtnActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#2563eb',
    color: '#1d4ed8',
    fontWeight: 700,
  },
  wizardTabBtnDone: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
    color: '#15803d',
  },
  wizardTabBtnLocked: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  wizardTabCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#e2e8f0',
    color: '#475569',
    fontSize: 10.5,
    fontWeight: 800,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  wizardTabCircleActive: {
    backgroundColor: '#2563eb',
    color: '#ffffff',
  },
  wizardTabCircleDone: {
    backgroundColor: '#16a34a',
    color: '#ffffff',
  },
  wizardTabLabel: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  liveSummaryStrip: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 6,
    borderTop: '1px dashed #e2e8f0',
  },
  summaryChipBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '4px 10px',
    borderRadius: 999,
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    color: '#334155',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  stepCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 14,
    padding: '20px 18px',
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
  step1FilterWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    marginBottom: 14,
  },
  searchBoxCompact: {
    position: 'relative',
    width: '100%',
  },
  searchBoxIcon: {
    position: 'absolute',
    left: 12,
    top: '50%',
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
  },
  searchBoxInput: {
    width: '100%',
    padding: '10px 12px 10px 36px',
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    fontSize: 13.5,
    color: '#0f172a',
    outline: 'none',
    boxSizing: 'border-box',
  },
  categoryPillsScroll: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    overflowX: 'auto',
    paddingBottom: 2,
  },
  categoryChip: {
    padding: '5px 12px',
    borderRadius: 999,
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  categoryChipActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
    color: '#ffffff',
  },
  serviceThumbBox: {
    width: 48,
    height: 48,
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
  popularMiniBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#fef3c7',
    color: '#b45309',
    fontSize: 10.5,
    fontWeight: 700,
    padding: '2px 7px',
    borderRadius: 999,
  },
  summaryServicePrice: {
    fontSize: 14.5,
    fontWeight: 800,
    color: '#2563eb',
    whiteSpace: 'nowrap',
  },
  serviceSelectorList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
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
    boxShadow: '0 0 0 1px #2563eb',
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
    width: '100%',
  },
  friendlyDateBadge: {
    fontSize: 12,
    fontWeight: 600,
    color: '#2563eb',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    padding: '2px 8px',
    borderRadius: 6,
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
    gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))',
    gap: 8,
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
    width: '100%',
  },
  stickyActionDock: {
    position: 'sticky',
    bottom: 12,
    zIndex: 30,
    backgroundColor: 'rgba(248, 250, 252, 0.92)',
    backdropFilter: 'blur(8px)',
    paddingTop: 6,
  },
  wizardNavRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  step4ActionsRow: {
    display: 'flex',
    alignItems: 'stretch',
    gap: 10,
    width: '100%',
  },
  btnWizardBack: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: 10,
    padding: '14px 16px',
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
    flexShrink: 0,
    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.05)',
  },
  btnWizardNext: {
    flex: 1,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 10,
    padding: '15px 20px',
    fontSize: 15,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
  },
  submitFooterBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  btnSubmitFinal: {
    flex: 1,
    width: '100%',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 10,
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
    padding: '20px 18px',
  },
  footerInner: {
    maxWidth: 680,
    margin: '0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  footerBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  footerLogoBox: {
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

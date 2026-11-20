import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { 
  CheckCircle2, 
  AlertCircle, 
  Calendar, 
  Clock, 
  User, 
  MapPin, 
  Phone, 
  Scissors,
  Loader2,
  ArrowRight
} from 'lucide-react';

export const PublicConfirmPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<any | null>(null);

  useEffect(() => {
    if (!token) {
      setErrorMsg('Token de confirmación no proporcionado en el enlace.');
      setLoading(false);
      return;
    }

    api.confirmarReservaPublica(token)
      .then((res) => {
        setSuccessData(res.data);
      })
      .catch((err) => {
        setErrorMsg(err.message || 'No fue posible validar tu confirmación de cita.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  if (loading) {
    return (
      <div style={styles.centerContainer}>
        <Loader2 size={44} className="spinning" color="#3b82f6" />
        <p style={{ marginTop: 16, color: '#94a3b8', fontSize: 16 }}>Validando enlace de confirmación...</p>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        {errorMsg ? (
          <div>
            <div style={styles.errorIconBox}>
              <AlertCircle size={48} color="#ef4444" />
            </div>
            <h2 style={styles.titleError}>Enlace Inválido o Expirado</h2>
            <p style={styles.desc}>{errorMsg}</p>
            <Link to="/login" style={styles.btnSecondary}>
              Volver al Inicio
            </Link>
          </div>
        ) : (
          <div>
            <div style={styles.successIconBox}>
              <CheckCircle2 size={54} color="#22c55e" />
            </div>

            <div style={styles.confirmedPill}>
              Cita Confirmada Exitosamente
            </div>

            <h1 style={styles.titleSuccess}>¡Todo Listo para tu Turno!</h1>
            <p style={styles.desc}>
              Hola <strong style={{ color: '#0f172a' }}>{successData?.cliente_nombre}</strong>, tu cita en{' '}
              <strong style={{ color: '#2563eb' }}>{successData?.negocio_nombre}</strong> ha sido validada y confirmada en la agenda del especialista.
            </p>

            {/* Ficha Resumen */}
            <div style={styles.detailsCard}>
              <div style={styles.detailRow}>
                <div style={styles.detailIcon}>
                  <Scissors size={18} color="#2563eb" />
                </div>
                <div>
                  <div style={styles.detailLabel}>Servicio</div>
                  <div style={styles.detailVal}>{successData?.servicio_nombre}</div>
                </div>
              </div>

              <div style={styles.detailRow}>
                <div style={styles.detailIcon}>
                  <User size={18} color="#7c3aed" />
                </div>
                <div>
                  <div style={styles.detailLabel}>Especialista Asignado</div>
                  <div style={styles.detailVal}>{successData?.barbero_nombre}</div>
                </div>
              </div>

              <div style={styles.detailRow}>
                <div style={styles.detailIcon}>
                  <Calendar size={18} color="#2563eb" />
                </div>
                <div>
                  <div style={styles.detailLabel}>Fecha</div>
                  <div style={styles.detailVal}>{successData?.fecha}</div>
                </div>
              </div>

              <div style={styles.detailRow}>
                <div style={styles.detailIcon}>
                  <Clock size={18} color="#d97706" />
                </div>
                <div>
                  <div style={styles.detailLabel}>Hora de Inicio</div>
                  <div style={styles.detailVal}>
                    {successData?.hora_inicio ? successData.hora_inicio.substring(0, 5) : ''} hrs
                  </div>
                </div>
              </div>

              {successData?.negocio_direccion && (
                <div style={styles.detailRow}>
                  <div style={styles.detailIcon}>
                    <MapPin size={18} color="#dc2626" />
                  </div>
                  <div>
                    <div style={styles.detailLabel}>Dirección del Local</div>
                    <div style={styles.detailVal}>{successData?.negocio_direccion}</div>
                  </div>
                </div>
              )}

              {successData?.negocio_telefono && (
                <div style={styles.detailRow}>
                  <div style={styles.detailIcon}>
                    <Phone size={18} color="#16a34a" />
                  </div>
                  <div>
                    <div style={styles.detailLabel}>Teléfono de Contacto</div>
                    <div style={styles.detailVal}>{successData?.negocio_telefono}</div>
                  </div>
                </div>
              )}
            </div>

            <div style={{ ...styles.actionRow, gap: 12, flexWrap: 'wrap' }}>
              {successData?.google_sync?.htmlLink && (
                <a
                  href={successData.google_sync.htmlLink}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    ...styles.btnPrimary,
                    backgroundColor: '#16a34a',
                    boxShadow: '0 4px 14px rgba(22, 163, 74, 0.25)'
                  }}
                >
                  <Calendar size={16} />
                  <span>Añadir a Google Calendar</span>
                </a>
              )}
              {successData?.slug_url && (
                <Link to={`/${successData.slug_url}`} style={styles.btnPrimary}>
                  <span>Ver Establecimiento</span>
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    backgroundColor: '#f8fafc',
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '32px 20px',
    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  centerContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    padding: 24,
  },
  card: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 16,
    padding: '44px 32px',
    maxWidth: 540,
    width: '100%',
    textAlign: 'center',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
  },
  successIconBox: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#dcfce7',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 18px',
  },
  errorIconBox: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#fee2e2',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 18px',
  },
  confirmedPill: {
    display: 'inline-block',
    backgroundColor: '#f0fdf4',
    border: '1px solid #bbf7d0',
    color: '#15803d',
    padding: '6px 14px',
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    marginBottom: 14,
  },
  titleSuccess: {
    fontSize: 24,
    fontWeight: 800,
    color: '#0f172a',
    margin: '0 0 10px',
    letterSpacing: '-0.02em',
  },
  titleError: {
    fontSize: 22,
    fontWeight: 800,
    color: '#dc2626',
    margin: '0 0 10px',
  },
  desc: {
    fontSize: 14.5,
    color: '#475569',
    lineHeight: 1.6,
    margin: '0 0 24px',
  },
  detailsCard: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: 12,
    padding: '20px 22px',
    textAlign: 'left',
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    marginBottom: 28,
  },
  detailRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
  },
  detailIcon: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
  },
  detailLabel: {
    fontSize: 11.5,
    color: '#64748b',
    textTransform: 'uppercase',
    fontWeight: 600,
    letterSpacing: '0.04em',
  },
  detailVal: {
    fontSize: 14.5,
    fontWeight: 600,
    color: '#0f172a',
    marginTop: 2,
  },
  actionRow: {
    display: 'flex',
    justifyContent: 'center',
  },
  btnPrimary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 8,
    padding: '13px 22px',
    fontSize: 14,
    fontWeight: 700,
    textDecoration: 'none',
    boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
    transition: 'background-color 0.15s ease',
  },
  btnSecondary: {
    display: 'inline-block',
    backgroundColor: '#ffffff',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    padding: '11px 22px',
    fontSize: 14,
    fontWeight: 600,
    textDecoration: 'none',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
  },
};

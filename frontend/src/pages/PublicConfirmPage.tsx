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
              Hola <strong style={{ color: '#ffffff' }}>{successData?.cliente_nombre}</strong>, tu cita en{' '}
              <strong style={{ color: '#60a5fa' }}>{successData?.negocio_nombre}</strong> ha sido validada y confirmada en la agenda del barbero.
            </p>

            {/* Ficha Resumen */}
            <div style={styles.detailsCard}>
              <div style={styles.detailRow}>
                <div style={styles.detailIcon}>
                  <Scissors size={18} color="#38bdf8" />
                </div>
                <div>
                  <div style={styles.detailLabel}>Servicio</div>
                  <div style={styles.detailVal}>{successData?.servicio_nombre}</div>
                </div>
              </div>

              <div style={styles.detailRow}>
                <div style={styles.detailIcon}>
                  <User size={18} color="#a855f7" />
                </div>
                <div>
                  <div style={styles.detailLabel}>Barbero Asignado</div>
                  <div style={styles.detailVal}>{successData?.barbero_nombre}</div>
                </div>
              </div>

              <div style={styles.detailRow}>
                <div style={styles.detailIcon}>
                  <Calendar size={18} color="#3b82f6" />
                </div>
                <div>
                  <div style={styles.detailLabel}>Fecha</div>
                  <div style={styles.detailVal}>{successData?.fecha}</div>
                </div>
              </div>

              <div style={styles.detailRow}>
                <div style={styles.detailIcon}>
                  <Clock size={18} color="#f59e0b" />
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
                    <MapPin size={18} color="#ef4444" />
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
                    <Phone size={18} color="#22c55e" />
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
                    boxShadow: '0 4px 14px rgba(22, 163, 74, 0.4)'
                  }}
                >
                  <Calendar size={16} />
                  <span>Añadir a Google Calendar</span>
                </a>
              )}
              {successData?.slug_url && (
                <Link to={`/${successData.slug_url}`} style={styles.btnPrimary}>
                  <span>Ver Barbería</span>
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
    backgroundColor: '#090d16',
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  centerContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#090d16',
  },
  card: {
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: 20,
    padding: '44px 36px',
    maxWidth: 540,
    width: '100%',
    textAlign: 'center',
    boxShadow: '0 16px 40px rgba(0, 0, 0, 0.5)',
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
  errorIconBox: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 20px',
  },
  confirmedPill: {
    display: 'inline-block',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    border: '1px solid rgba(34, 197, 94, 0.3)',
    color: '#4ade80',
    padding: '6px 14px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    marginBottom: 14,
  },
  titleSuccess: {
    fontSize: 24,
    fontWeight: 800,
    color: '#ffffff',
    margin: '0 0 10px',
  },
  titleError: {
    fontSize: 22,
    fontWeight: 700,
    color: '#f87171',
    margin: '0 0 10px',
  },
  desc: {
    fontSize: 14,
    color: '#94a3b8',
    lineHeight: 1.6,
    margin: '0 0 24px',
  },
  detailsCard: {
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 14,
    padding: '18px 20px',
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
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#0f172a',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  detailLabel: {
    fontSize: 11,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  detailVal: {
    fontSize: 14,
    fontWeight: 600,
    color: '#f8fafc',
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
    borderRadius: 10,
    padding: '12px 24px',
    fontSize: 14,
    fontWeight: 600,
    textDecoration: 'none',
    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)',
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
};

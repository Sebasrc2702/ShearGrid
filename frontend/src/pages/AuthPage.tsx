import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { 
  Lock, 
  Mail, 
  User, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle, 
  Store, 
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthPage: React.FC = () => {
  const { currentUser, login, register } = useAuth();
  const navigate = useNavigate();

  const [isRedirecting, setIsRedirecting] = useState(false);

  // Si ya está autenticado con estado activo y no está en proceso de redirección con animación de éxito, ir directamente a su tablero
  if (currentUser && (currentUser.estado || '').toLowerCase() === 'activo' && !isRedirecting) {
    const target = currentUser.redirectTo || '/dashboard';
    return <Navigate to={target} replace />;
  }

  const [mode, setMode] = useState<'login' | 'register'>('login');
  
  // Campos del formulario (únicamente correo y contraseña para login)
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Estados de carga y feedback
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mode === 'register') {
      if (!nombre.trim()) {
        setErrorMsg('El nombre completo es obligatorio');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Las contraseñas no coinciden');
        return;
      }
      if (password.length < 4) {
        setErrorMsg('La contraseña debe tener al menos 4 caracteres');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await login(email, password);
        if (res.success) {
          setIsRedirecting(true);
          const userName = res.usuario?.nombre || 'Usuario';
          const userRole = res.usuario?.rol_nombre || 'Usuario';
          setSuccessMsg(`¡Bienvenido al sistema, ${userName}! Has iniciado sesión exitosamente.`);
          sessionStorage.setItem('sg_welcome_toast', `Sesión activa como ${userRole}. Espacio de trabajo cargado.`);
          const target = res.usuario?.redirectTo || '/dashboard';
          setTimeout(() => {
            navigate(target);
          }, 1000);
        } else {
          setErrorMsg(res.message);
        }
      } else {
        const res = await register(nombre, email, password);
        if (res.success) {
          setIsRedirecting(true);
          const userName = res.usuario?.nombre || nombre;
          setSuccessMsg(`¡Cuenta registrada exitosamente! Bienvenido, ${userName}.`);
          sessionStorage.setItem('sg_welcome_toast', `¡Cuenta activada! Bienvenido al sistema.`);
          const target = res.usuario?.redirectTo || '/dashboard';
          setTimeout(() => {
            navigate(target);
          }, 1000);
        } else {
          setErrorMsg(res.message);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error en la autenticación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.pageContainer}>
      {/* Fondo decorativo con gradientes sutiles */}
      <div style={styles.bgGlow1} />
      <div style={styles.bgGlow2} />

      <div style={styles.card}>
        {/* Cabecera / Marca */}
        <div style={styles.header}>
          <div style={styles.logoBadge}>
            <Store size={26} color="#ffffff" />
          </div>
          <h1 style={styles.brandTitle}>Miscelánea SG</h1>
          <p style={styles.brandSubtitle}>
            Sistema Integral de Inventarios, Kardex y Punto de Venta
          </p>
        </div>

        {/* Selector de Modo: Iniciar Sesión / Registrarse */}
        <div style={styles.tabsContainer}>
          <button
            type="button"
            onClick={() => { setMode('login'); setErrorMsg(null); }}
            style={{
              ...styles.tabBtn,
              ...(mode === 'login' ? styles.tabBtnActive : {}),
            }}
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setErrorMsg(null); }}
            style={{
              ...styles.tabBtn,
              ...(mode === 'register' ? styles.tabBtnActive : {}),
            }}
          >
            Crear Cuenta
          </button>
        </div>

        {/* Mensajes de Alerta */}
        {errorMsg && (
          <div style={styles.alertError}>
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div style={styles.alertSuccess}>
            <CheckCircle2 size={18} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Formulario */}
        <form onSubmit={handleSubmit} style={styles.form}>
          {mode === 'register' && (
            <div style={styles.formGroup}>
              <label style={styles.label}>Nombre Completo</label>
              <div style={styles.inputWrapper}>
                <User size={18} color="#94a3b8" style={styles.inputIcon} />
                <input
                  type="text"
                  required
                  placeholder="Ej. Juan Pérez"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>
          )}

          <div style={styles.formGroup}>
            <label style={styles.label}>Correo Electrónico</label>
            <div style={styles.inputWrapper}>
              <Mail size={18} color="#94a3b8" style={styles.inputIcon} />
              <input
                type="email"
                required
                placeholder="usuario@miscelaneasg.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Contraseña</label>
            <div style={styles.inputWrapper}>
              <Lock size={18} color="#94a3b8" style={styles.inputIcon} />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={styles.input}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
                title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
              >
                {showPassword ? <EyeOff size={18} color="#64748b" /> : <Eye size={18} color="#64748b" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div style={styles.formGroup}>
              <label style={styles.label}>Confirmar Contraseña</label>
              <div style={styles.inputWrapper}>
                <Lock size={18} color="#94a3b8" style={styles.inputIcon} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || isRedirecting}
            style={{
              ...styles.submitBtn,
              backgroundColor: isRedirecting ? '#16a34a' : '#2563eb',
              opacity: (loading || isRedirecting) ? 0.85 : 1,
            }}
          >
            {isRedirecting ? (
              <span>✓ ¡Bienvenido! Ingresando...</span>
            ) : loading ? (
              <span>Verificando credenciales...</span>
            ) : (
              <>
                <span>{mode === 'login' ? 'Ingresar al Sistema' : 'Registrar Cuenta'}</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  pageContainer: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
    padding: '1.5rem',
    position: 'relative',
    overflow: 'hidden',
    fontFamily: 'inherit',
  },
  bgGlow1: {
    position: 'absolute',
    width: '450px',
    height: '450px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(37,99,235,0.25) 0%, rgba(37,99,235,0) 70%)',
    top: '-80px',
    left: '-80px',
    pointerEvents: 'none',
  },
  bgGlow2: {
    position: 'absolute',
    width: '450px',
    height: '450px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(147,51,234,0.2) 0%, rgba(147,51,234,0) 70%)',
    bottom: '-80px',
    right: '-80px',
    pointerEvents: 'none',
  },
  card: {
    width: '100%',
    maxWidth: '440px',
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
    padding: '2.25rem',
    position: 'relative',
    zIndex: 10,
  },
  header: {
    textAlign: 'center',
    marginBottom: '1.5rem',
  },
  logoBadge: {
    width: '54px',
    height: '54px',
    borderRadius: '14px',
    backgroundColor: '#2563eb',
    background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 10px 15px -3px rgba(37, 99, 235, 0.35)',
    marginBottom: '0.75rem',
  },
  brandTitle: {
    fontSize: '1.5rem',
    fontWeight: 800,
    color: '#0f172a',
    margin: 0,
    letterSpacing: '-0.025em',
  },
  brandSubtitle: {
    fontSize: '0.85rem',
    color: '#64748b',
    marginTop: '0.35rem',
  },
  tabsContainer: {
    display: 'flex',
    backgroundColor: '#f1f5f9',
    borderRadius: '10px',
    padding: '4px',
    marginBottom: '1.5rem',
    gap: '4px',
  },
  tabBtn: {
    flex: 1,
    padding: '0.6rem 0.5rem',
    border: 'none',
    backgroundColor: 'transparent',
    borderRadius: '8px',
    fontSize: '0.88rem',
    fontWeight: 600,
    color: '#64748b',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  tabBtnActive: {
    backgroundColor: '#ffffff',
    color: '#2563eb',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  alertError: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    border: '1px solid #fecaca',
    padding: '0.65rem 0.85rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    marginBottom: '1rem',
  },
  alertSuccess: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    backgroundColor: '#ecfdf5',
    color: '#065f46',
    border: '1px solid #6ee7b7',
    padding: '0.85rem 1rem',
    borderRadius: '10px',
    fontSize: '0.88rem',
    fontWeight: 600,
    marginBottom: '1.25rem',
    boxShadow: '0 2px 8px rgba(16, 185, 129, 0.15)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem',
  },
  label: {
    fontSize: '0.82rem',
    fontWeight: 600,
    color: '#334155',
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: '0.75rem',
    pointerEvents: 'none',
  },
  input: {
    width: '100%',
    padding: '0.65rem 0.75rem 0.65rem 2.35rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  },
  eyeBtn: {
    position: 'absolute',
    right: '0.65rem',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '4px',
  },
  submitBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    fontSize: '0.92rem',
    fontWeight: 700,
    cursor: 'pointer',
    marginTop: '0.5rem',
    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)',
    transition: 'background-color 0.15s ease',
  },
};

export default AuthPage;

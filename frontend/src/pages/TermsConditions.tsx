import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, ShieldCheck, Mail } from 'lucide-react';

export const TermsConditions: React.FC = () => {
  useEffect(() => {
    document.title = 'Términos y Condiciones — ShearGrid';
    window.scrollTo(0, 0);
  }, []);

  return (
    <div style={styles.page}>
      {/* Barra superior limpia */}
      <header style={styles.header}>
        <div style={styles.headerInner}>
          <a href="/inicio/index.html" style={styles.brandLink}>
            <span style={styles.sgBadge}>SG</span>
            <span style={styles.brandName}>ShearGrid</span>
          </a>

          <nav style={styles.headerNav} aria-label="Navegación legal">
            <Link to="/privacy" style={styles.navLink}>
              Política de Privacidad
            </Link>
            <a href="/inicio/index.html" style={styles.backBtn}>
              <ArrowLeft size={15} />
              <span>Volver al inicio</span>
            </a>
          </nav>
        </div>
      </header>

      {/* Contenido principal */}
      <main style={styles.main}>
        <article style={styles.card}>
          <div style={styles.heroBlock}>
            <div style={styles.pill}>
              <FileText size={14} />
              <span>Documento Legal &bull; Condiciones de Uso</span>
            </div>
            <h1 style={styles.title}>Términos y Condiciones de Uso</h1>
            <p style={styles.meta}>
              Última actualización: Noviembre de 2026 &bull; Plataforma <strong>ShearGrid</strong>
            </p>
            <p style={styles.intro}>
              Bienvenido a <strong>ShearGrid</strong>. Al acceder, registrarte o utilizar nuestra plataforma de
              agendamiento en línea y administración de negocios de belleza, bienestar y cuidado personal, aceptas
              cumplir estos Términos y Condiciones. Te invitamos a leerlos detenidamente antes de utilizar el servicio.
            </p>
          </div>

          <section style={styles.section}>
            <h2 style={styles.h2}>1. Objeto y Descripción del Servicio</h2>
            <p style={styles.p}>
              <strong>ShearGrid</strong> es una plataforma digital en la nube (Software como Servicio / SaaS) que permite
              a negocios de servicios (salones de belleza, spas, centros de estética y barberías) y especialistas
              independientes publicar su catálogo de servicios, configurar sus horarios y disponibilidad, recibir reservas
              en línea de sus clientes sin necesidad de registro previo y gestionar su agenda diaria.
            </p>
            <p style={styles.p}>
              ShearGrid actúa exclusivamente como intermediario tecnológico para la programación de turnos. La prestación
              efectiva de los servicios, su calidad, precios y cobros son responsabilidad exclusiva de cada
              establecimiento registrado.
            </p>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>2. Cuentas de Barberías, Administradores y Personal</h2>
            <ul style={styles.list}>
              <li style={styles.li}>
                <strong>Administradores (Dueños):</strong> son responsables de la veracidad de la información comercial de
                su barbería, la configuración de servicios y la gestión de altas y bajas de su personal en la plataforma.
              </li>
              <li style={styles.li}>
                <strong>Barberos:</strong> disponen de credenciales individuales e intransferibles para gestionar su
                propia agenda, jornadas semanales y bloqueos de horario.
              </li>
              <li style={styles.li}>
                <strong>Seguridad de credenciales:</strong> cada usuario es responsable de mantener la confidencialidad
                de su contraseña y notificar de inmediato cualquier acceso no autorizado a{' '}
                <a href="mailto:hola@sheargrid.com" style={styles.inlineLink}>
                  hola@sheargrid.com
                </a>
                .
              </li>
            </ul>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>3. Reservas de Clientes y Pagos</h2>
            <ul style={styles.list}>
              <li style={styles.li}>
                Las reservas realizadas a través del enlace público de cada barbería quedan sujetas a confirmación por
                correo electrónico y a la disponibilidad efectiva mostrada en el calendario.
              </li>
              <li style={styles.li}>
                <strong>Sin pagos obligatorios en línea:</strong> ShearGrid no procesa pagos ni retiene dinero de los
                clientes a través de pasarelas bancarias para agendar una cita; el pago por los servicios se realiza
                directamente en el establecimiento de la barbería.
              </li>
              <li style={styles.li}>
                Los clientes se comprometen a proporcionar datos de contacto reales (nombre, correo y teléfono) para
                recibir la confirmación de su turno y evitar bloqueos indebidos en la agenda del barbero.
              </li>
            </ul>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>4. Integración Opcional con Google Calendar</h2>
            <p style={styles.p}>
              Los profesionales pueden vincular voluntariamente su cuenta de <strong>Google Calendar</strong> para recibir
              automáticamente sus citas confirmadas. Al habilitar esta función:
            </p>
            <ul style={styles.list}>
              <li style={styles.li}>
                Autorizas a ShearGrid a crear y actualizar los eventos asociados a tus citas confirmadas en tu calendario.
              </li>
              <li style={styles.li}>
                El uso de la información obtenida mediante las APIs de Google se rige por nuestra{' '}
                <Link to="/privacy" style={styles.inlineLink}>
                  Política de Privacidad
                </Link>{' '}
                y por la Política de Datos de Usuario de los Servicios API de Google.
              </li>
              <li style={styles.li}>
                Puedes revocar esta vinculación en cualquier momento sin afectar el funcionamiento básico de tu agenda en
                ShearGrid.
              </li>
            </ul>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>5. Uso Aceptable y Prohibiciones</h2>
            <p style={styles.p}>Al utilizar ShearGrid te comprometes a no:</p>
            <ul style={styles.list}>
              <li style={styles.li}>
                Utilizar la plataforma para enviar spam, realizar reservas falsas masivas o interferir con la operación de
                terceros.
              </li>
              <li style={styles.li}>
                Intentar vulnerar los mecanismos de seguridad, el aislamiento multi-tenant entre barberías o realizar
                ingeniería inversa sobre el servicio.
              </li>
              <li style={styles.li}>
                Cargar contenido ilícito, ofensivo o que infrinja derechos de propiedad intelectual de terceros.
              </li>
            </ul>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>6. Propiedad Intelectual</h2>
            <p style={styles.p}>
              Todos los derechos sobre la marca <strong>ShearGrid</strong>, su isotipo <strong>SG</strong>, diseño de
              interfaz, código fuente y funcionalidades pertenecen a ShearGrid. Cada barbería conserva la plena titularidad
              sobre su nombre comercial, logotipos, imágenes y datos de clientes cargados en su cuenta.
            </p>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>7. Disponibilidad del Servicio y Limitación de Responsabilidad</h2>
            <p style={styles.p}>
              ShearGrid realiza esfuerzos razonables para mantener la plataforma disponible y segura de forma continua. No
              obstante, no garantizamos la ausencia absoluta de interrupciones causadas por mantenimientos programados,
              fallas de conectividad externa o interrupciones de proveedores de terceros (como servicios de correo o APIs
              externas).
            </p>
            <p style={styles.p}>
              ShearGrid no es responsable por cancelaciones, inasistencias de clientes ni disputas comerciales que puedan
              surgir entre una barbería y sus clientes.
            </p>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>8. Modificaciones y Legislación Aplicable</h2>
            <p style={styles.p}>
              Podemos actualizar estos Términos y Condiciones cuando sea necesario por razones operativas o legales. El uso
              continuado de la plataforma tras la publicación de cambios implica la aceptación de la versión vigente. Estos
              términos se rigen por las leyes aplicables de la República de Colombia.
            </p>
          </section>

          <footer style={styles.cardFooter}>
            <div style={styles.footerContact}>
              <Mail size={16} color="#2563eb" />
              <span>
                Soporte y consultas legales:{' '}
                <a href="mailto:hola@sheargrid.com" style={styles.inlineLink}>
                  hola@sheargrid.com
                </a>
              </span>
            </div>
            <Link to="/privacy" style={styles.crossLink}>
              <ShieldCheck size={15} />
              <span>Leer Política de Privacidad</span>
            </Link>
          </footer>
        </article>
      </main>

      <footer style={styles.pageFooter}>
        <p style={styles.pageFooterText}>
          &copy; {new Date().getFullYear()} ShearGrid. Todos los derechos reservados. &bull;{' '}
          <Link to="/privacy" style={styles.footerLink}>
            Política de Privacidad
          </Link>{' '}
          &bull;{' '}
          <Link to="/terms" style={styles.footerLink}>
            Términos y Condiciones
          </Link>
        </p>
      </footer>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    backdropFilter: 'blur(12px)',
    borderBottom: '1px solid #e2e8f0',
  },
  headerInner: {
    maxWidth: '920px',
    margin: '0 auto',
    padding: '0.9rem 1.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    flexWrap: 'wrap',
  },
  brandLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.6rem',
    textDecoration: 'none',
    color: '#0f172a',
  },
  sgBadge: {
    width: '30px',
    height: '30px',
    borderRadius: '8px',
    backgroundColor: '#111318',
    color: '#ffffff',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.8rem',
    fontWeight: 800,
    letterSpacing: '-0.03em',
  },
  brandName: {
    fontSize: '1.1rem',
    fontWeight: 800,
    letterSpacing: '-0.02em',
  },
  headerNav: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    flexWrap: 'wrap',
  },
  navLink: {
    fontSize: '0.86rem',
    fontWeight: 600,
    color: '#475569',
    textDecoration: 'none',
  },
  backBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.48rem 0.9rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '0.84rem',
    fontWeight: 600,
    textDecoration: 'none',
  },
  main: {
    flex: 1,
    maxWidth: '920px',
    width: '100%',
    margin: '0 auto',
    padding: '2.5rem 1.25rem 3.5rem',
    boxSizing: 'border-box',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '18px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 8px 30px -12px rgba(15, 23, 42, 0.08)',
    padding: 'clamp(1.5rem, 4vw, 3rem)',
  },
  heroBlock: {
    paddingBottom: '1.75rem',
    marginBottom: '2rem',
    borderBottom: '1px solid #f1f5f9',
  },
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.32rem 0.8rem',
    borderRadius: '999px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#1d4ed8',
    fontSize: '0.78rem',
    fontWeight: 700,
    marginBottom: '0.9rem',
  },
  title: {
    margin: '0 0 0.5rem',
    fontSize: 'clamp(1.75rem, 3.2vw, 2.35rem)',
    fontWeight: 800,
    letterSpacing: '-0.03em',
    color: '#0f172a',
  },
  meta: {
    margin: '0 0 1.25rem',
    fontSize: '0.88rem',
    color: '#64748b',
  },
  intro: {
    margin: 0,
    fontSize: '1rem',
    lineHeight: 1.7,
    color: '#334155',
  },
  section: {
    marginBottom: '2rem',
  },
  h2: {
    margin: '0 0 0.75rem',
    fontSize: '1.2rem',
    fontWeight: 700,
    color: '#0f172a',
    letterSpacing: '-0.015em',
  },
  p: {
    margin: '0 0 0.85rem',
    fontSize: '0.95rem',
    lineHeight: 1.7,
    color: '#334155',
  },
  list: {
    margin: '0.25rem 0 0.75rem',
    paddingLeft: '1.35rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.55rem',
  },
  li: {
    fontSize: '0.94rem',
    lineHeight: 1.65,
    color: '#334155',
  },
  inlineLink: {
    color: '#2563eb',
    fontWeight: 600,
    textDecoration: 'none',
  },
  cardFooter: {
    marginTop: '2.25rem',
    paddingTop: '1.5rem',
    borderTop: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '1rem',
  },
  footerContact: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.9rem',
    color: '#475569',
  },
  crossLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.55rem 1rem',
    borderRadius: '9px',
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    fontSize: '0.86rem',
    fontWeight: 600,
    textDecoration: 'none',
  },
  pageFooter: {
    padding: '1.5rem 1rem',
    textAlign: 'center',
    borderTop: '1px solid #e2e8f0',
    backgroundColor: '#ffffff',
  },
  pageFooterText: {
    margin: 0,
    fontSize: '0.82rem',
    color: '#64748b',
  },
  footerLink: {
    color: '#475569',
    textDecoration: 'none',
    fontWeight: 600,
  },
};

export default TermsConditions;

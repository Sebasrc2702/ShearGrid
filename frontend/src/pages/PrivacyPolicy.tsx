import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Calendar, Lock, Mail, FileText } from 'lucide-react';

export const PrivacyPolicy: React.FC = () => {
  useEffect(() => {
    document.title = 'Política de Privacidad — ShearGrid';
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
            <Link to="/terms" style={styles.navLink}>
              Términos y Condiciones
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
              <ShieldCheck size={14} />
              <span>Documento Legal &bull; Protección de Datos</span>
            </div>
            <h1 style={styles.title}>Política de Privacidad</h1>
            <p style={styles.meta}>
              Última actualización: Noviembre de 2026 &bull; Plataforma <strong>ShearGrid</strong>
            </p>
            <p style={styles.intro}>
              En <strong>ShearGrid</strong> valoramos y protegemos la privacidad de los negocios (salones de belleza, spas,
              centros de estética y barberías), administradores, especialistas y clientes que utilizan nuestra plataforma
              de agendamiento en línea. Esta Política de Privacidad describe de forma clara qué datos recopilamos, cómo
              los utilizamos, cómo funciona la integración opcional con <strong>Google Calendar</strong> y qué derechos
              tienen los titulares de la información.
            </p>
          </div>

          <section style={styles.section}>
            <h2 style={styles.h2}>1. Responsable del Tratamiento</h2>
            <p style={styles.p}>
              La plataforma <strong>ShearGrid</strong> presta servicios tecnológicos de software (SaaS) para la gestión
              de reservas, horarios y personal de negocios de belleza, bienestar y cuidado personal. Cada establecimiento
              registrado actúa como responsable directo de la relación comercial con sus clientes finales, mientras que
              ShearGrid actúa como proveedor tecnológico y encargado del tratamiento seguro de la información alojada en la
              plataforma.
            </p>
            <p style={styles.p}>
              Para consultas sobre privacidad o ejercicio de derechos sobre datos personales, puedes contactarnos en:{' '}
              <a href="mailto:hola@sheargrid.com" style={styles.inlineLink}>
                hola@sheargrid.com
              </a>
              .
            </p>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>2. Datos que Recopilamos</h2>
            <p style={styles.p}>Recopilamos únicamente los datos estrictamente necesarios para operar el servicio:</p>
            <ul style={styles.list}>
              <li style={styles.li}>
                <strong>Datos de Barberías y Administradores:</strong> nombre comercial, dirección, teléfono de contacto,
                correo electrónico, catálogo de servicios, precios referenciales, logotipo y banner del establecimiento.
              </li>
              <li style={styles.li}>
                <strong>Datos del Personal (Barberos):</strong> nombre completo, correo electrónico, número de teléfono,
                credenciales de acceso (almacenadas mediante hash criptográfico seguro), horarios laborales y bloqueos de
                disponibilidad.
              </li>
              <li style={styles.li}>
                <strong>Datos de Agendamiento de Clientes:</strong> nombre, correo electrónico, número de teléfono,
                servicio seleccionado, barbero elegido, fecha, hora y notas opcionales de la reserva. Los clientes no
                están obligados a crear una cuenta ni ingresar datos bancarios en la plataforma.
              </li>
              <li style={styles.li}>
                <strong>Datos Técnicos Mínimos:</strong> registros de autenticación de sesión y trazabilidad básica de
                seguridad para prevenir accesos no autorizados.
              </li>
            </ul>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>3. Finalidad del Uso de la Información</h2>
            <p style={styles.p}>Utilizamos la información recopilada exclusivamente para:</p>
            <ul style={styles.list}>
              <li style={styles.li}>
                Gestionar, confirmar, reprogramar o cancelar citas solicitadas por los clientes en el enlace público de
                cada barbería.
              </li>
              <li style={styles.li}>
                Enviar correos transaccionales de confirmación de reserva al cliente y notificaciones operativas al
                barbero asignado.
              </li>
              <li style={styles.li}>
                Calcular en tiempo real la disponibilidad de turnos evitando solapamientos con jornadas, descansos o
                bloqueos del personal.
              </li>
              <li style={styles.li}>
                Sincronizar citas confirmadas con Google Calendar únicamente cuando el profesional haya autorizado de
                manera expresa dicha integración.
              </li>
              <li style={styles.li}>
                Mantener la estabilidad, seguridad y soporte técnico de la plataforma. <strong>ShearGrid no vende,
                alquila ni comercializa datos personales con terceros</strong> ni los utiliza con fines publicitarios.
              </li>
            </ul>
          </section>

          <section style={styles.highlightBox}>
            <div style={styles.highlightHeader}>
              <Calendar size={18} color="#1d4ed8" />
              <h2 style={styles.highlightTitle}>4. Integración Opcional con Google Calendar (Google APIs)</h2>
            </div>
            <p style={styles.p}>
              ShearGrid ofrece a los barberos y administradores la opción voluntaria de conectar su cuenta personal de{' '}
              <strong>Google Calendar</strong> mediante autorización oficial OAuth 2.0 de Google.
            </p>
            <ul style={styles.list}>
              <li style={styles.li}>
                <strong>Alcance limitado:</strong> el permiso otorgado se utiliza exclusivamente para crear o actualizar
                en el calendario del profesional los eventos correspondientes a las citas confirmadas en ShearGrid
                (incluyendo fecha, hora, servicio y nombre del cliente).
              </li>
              <li style={styles.li}>
                <strong>No lectura ni uso secundario:</strong> ShearGrid no utiliza los datos de Google Calendar para
                fines publicitarios, perfilamiento, venta de datos ni entrenamiento de modelos de inteligencia artificial.
              </li>
              <li style={styles.li}>
                <strong>Almacenamiento y revocación:</strong> los tokens de autorización se resguardan en el servidor con
                acceso restringido. El profesional puede desconectar o revocar el acceso en cualquier momento desde la
                configuración de seguridad de su cuenta de Google (
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={styles.inlineLink}
                >
                  myaccount.google.com/permissions
                </a>
                ) o solicitando su desvinculación en el panel de ShearGrid.
              </li>
              <li style={styles.li}>
                <strong>Cumplimiento de Uso Limitado de Google:</strong> el uso y la transferencia por parte de ShearGrid
                de la información recibida de las APIs de Google a cualquier otra aplicación se adhieren estrictamente a
                la{' '}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={styles.inlineLink}
                >
                  Política de Datos de Usuario de los Servicios API de Google
                </a>
                , incluidos los requisitos de <strong>Uso Limitado (Limited Use)</strong>.
              </li>
            </ul>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>5. Aislamiento Multi-Tenant y Seguridad de la Información</h2>
            <div style={styles.securityGrid}>
              <div style={styles.securityItem}>
                <Lock size={16} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Aislamiento por Barbería:</strong> cada establecimiento opera en un entorno lógico aislado
                  (arquitectura multi-tenant). Ninguna barbería puede consultar las citas, clientes ni personal de otro
                  establecimiento.
                </div>
              </div>
              <div style={styles.securityItem}>
                <ShieldCheck size={16} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Protección Técnica:</strong> las comunicaciones se transmiten cifradas mediante HTTPS/TLS, las
                  contraseñas se almacenan con algoritmos de hashing seguros y el acceso al panel está regulado mediante
                  control de permisos por rol (RBAC).
                </div>
              </div>
            </div>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>6. Conservación de Datos y Desvinculación de Personal</h2>
            <p style={styles.p}>
              Los datos de agendamiento se conservan mientras la barbería mantenga su cuenta activa en ShearGrid o por el
              tiempo necesario para mantener la trazabilidad operativa de citas pasadas. Cuando un administrador desvincula
              a un barbero del equipo, se revoca inmediatamente su acceso y sus tokens de Google Calendar, preservando
              únicamente la integridad histórica de las citas atendidas para el establecimiento.
            </p>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>7. Derechos de los Titulares (Habeas Data)</h2>
            <p style={styles.p}>
              De conformidad con la normativa aplicable de protección de datos personales (incluida la Ley 1581 de 2012
              de Colombia y estándares internacionales equivalentes), los titulares pueden solicitar en cualquier momento:
            </p>
            <ul style={styles.list}>
              <li style={styles.li}>Conocer, actualizar y rectificar sus datos personales registrados.</li>
              <li style={styles.li}>Solicitar la supresión de sus datos o la revocación de autorizaciones otorgadas.</li>
              <li style={styles.li}>
                Presentar consultas o reclamos relacionados con el tratamiento de su información escribiendo a{' '}
                <a href="mailto:hola@sheargrid.com" style={styles.inlineLink}>
                  hola@sheargrid.com
                </a>
                .
              </li>
            </ul>
          </section>

          <section style={styles.section}>
            <h2 style={styles.h2}>8. Cambios a esta Política</h2>
            <p style={styles.p}>
              ShearGrid podrá actualizar esta Política de Privacidad para reflejar mejoras técnicas o cambios normativos.
              Cualquier modificación relevante se publicará en esta misma dirección indicando la fecha de la última
              actualización.
            </p>
          </section>

          <footer style={styles.cardFooter}>
            <div style={styles.footerContact}>
              <Mail size={16} color="#2563eb" />
              <span>
                Contacto de privacidad:{' '}
                <a href="mailto:hola@sheargrid.com" style={styles.inlineLink}>
                  hola@sheargrid.com
                </a>
              </span>
            </div>
            <Link to="/terms" style={styles.crossLink}>
              <FileText size={15} />
              <span>Leer Términos y Condiciones</span>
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
  highlightBox: {
    marginBottom: '2rem',
    padding: '1.5rem',
    borderRadius: '14px',
    backgroundColor: '#f8fbff',
    border: '1px solid #bfdbfe',
  },
  highlightHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.55rem',
    marginBottom: '0.75rem',
  },
  highlightTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#1e3a8a',
  },
  securityGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '1rem',
  },
  securityItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.7rem',
    padding: '1rem',
    borderRadius: '12px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    fontSize: '0.9rem',
    lineHeight: 1.6,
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

export default PrivacyPolicy;

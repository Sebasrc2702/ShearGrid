import Link from 'next/link';

export default function PaginaInicio() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Fondo con iluminación ambiental elegante */}
      <div
        style={{
          position: 'absolute',
          top: '-15%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '800px',
          height: '450px',
          background: 'radial-gradient(circle, rgba(245, 158, 11, 0.14) 0%, rgba(59, 130, 246, 0.05) 50%, transparent 70%)',
          filter: 'blur(70px)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Header Minimalista */}
      <header
        style={{
          padding: '1.5rem 0',
          position: 'relative',
          zIndex: 10,
        }}
      >
        <div
          className="contenedor"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                color: '#09090b',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.2rem',
                boxShadow: '0 0 25px rgba(245, 158, 11, 0.35)',
              }}
            >
              ✂️
            </div>
            <div>
              <span style={{ fontSize: '1.35rem', fontWeight: 900, letterSpacing: '-0.03em' }}>
                Barber<span style={{ color: 'var(--acento)' }}>Flow</span>
              </span>
              <div style={{ fontSize: '0.7rem', color: 'var(--texto-apagado)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                SaaS Multi-Tenant • Google Calendar
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Link
              href="/barberia-demo"
              style={{
                fontSize: '0.85rem',
                color: 'var(--texto-suave)',
                padding: '0.45rem 0.85rem',
                borderRadius: '8px',
                textDecoration: 'none',
              }}
            >
              Demo Pública
            </Link>
            <Link
              href="/login"
              className="boton-primario"
              style={{
                fontSize: '0.85rem',
                padding: '0.5rem 1.1rem',
                borderRadius: '8px',
              }}
            >
              Acceso Staff 🔐
            </Link>
          </div>
        </div>
      </header>

      {/* Cuerpo Principal: Las Dos Únicas Entradas del Sistema */}
      <main
        style={{
          position: 'relative',
          zIndex: 10,
          padding: '2rem 0 3.5rem 0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div className="contenedor" style={{ maxWidth: '960px', textAlign: 'center' }}>
          {/* Badge de Integración con Google Calendar */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '0.4rem 1.1rem',
              borderRadius: '9999px',
              background: 'rgba(59, 130, 246, 0.1)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              color: '#60a5fa',
              fontSize: '0.85rem',
              fontWeight: 700,
              marginBottom: '1.5rem',
            }}
          >
            <span>📅</span>
            <span>Integración Google Calendar + Confirmaciones por Correo Electrónico</span>
          </div>

          {/* Titular Principal */}
          <h1
            style={{
              fontSize: 'clamp(2.4rem, 5.5vw, 4rem)',
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: '-0.035em',
              marginBottom: '1.25rem',
            }}
          >
            Agendamiento inteligente para barberías{' '}
            <span
              style={{
                background: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 60%, #ffffff 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              sincronizado con Google Calendar
            </span>
          </h1>

          <p
            style={{
              fontSize: '1.15rem',
              color: 'var(--texto-suave)',
              lineHeight: 1.6,
              maxWidth: '680px',
              margin: '0 auto 3rem auto',
            }}
          >
            Cuando el cliente o el barbero agenda una cita mediante el formulario, el usuario recibe su
            notificación por correo con archivo .ics y al barbero le llega el espacio directo a su
            Google Calendar sin citas duplicadas.
          </p>

          {/* LAS DOS ÚNICAS PUERTAS DE ENTRADA AL SISTEMA */}
          <div
            style={{
              display: 'grid',
              gap: '1.75rem',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              textAlign: 'left',
              marginBottom: '3rem',
            }}
          >
            {/* ENTRADA 1: SISTEMA DE RESERVAS DEMO (CLIENTE) */}
            <div
              className="tarjeta-premium"
              style={{
                border: '2px solid rgba(245, 158, 11, 0.35)',
                background: 'linear-gradient(180deg, rgba(28, 25, 18, 0.85) 0%, rgba(18, 18, 22, 0.95) 100%)',
                padding: '2.25rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      color: 'var(--acento)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      background: 'var(--acento-suave)',
                      border: '1px solid var(--acento-borde)',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '9999px',
                    }}
                  >
                    Portal de Clientes
                  </span>
                  <span style={{ fontSize: '1.75rem' }}>💈</span>
                </div>

                <h2 style={{ fontSize: '1.6rem', fontWeight: 900, marginBottom: '0.75rem' }}>
                  Sistema de Reservas Demo
                </h2>
                <p style={{ color: 'var(--texto-suave)', fontSize: '0.95rem', lineHeight: 1.55, marginBottom: '1.5rem' }}>
                  Ingresa como cliente para seleccionar servicio, barbero y turno en tiempo real. Al confirmar,
                  recibirás el correo y el botón directo para agregar la cita a tu Google Calendar.
                </p>
              </div>

              <div>
                <Link
                  href="/barberia-demo"
                  className="boton-primario"
                  style={{
                    width: '100%',
                    padding: '1rem',
                    fontSize: '1rem',
                    borderRadius: '12px',
                    textAlign: 'center',
                  }}
                >
                  Entrar al Sistema de Reservas Demo →
                </Link>
                <div style={{ textAlign: 'center', marginTop: '0.65rem', fontSize: '0.75rem', color: 'var(--texto-apagado)' }}>
                  Acceso directo sin registro previo • barberflow.com/barberia-demo
                </div>
              </div>
            </div>

            {/* ENTRADA 2: INICIAR SESIÓN AL SAAS (STAFF) */}
            <div
              className="tarjeta-premium"
              style={{
                border: '2px solid rgba(59, 130, 246, 0.35)',
                background: 'linear-gradient(180deg, rgba(18, 24, 35, 0.85) 0%, rgba(18, 18, 22, 0.95) 100%)',
                padding: '2.25rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      color: '#60a5fa',
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      background: 'rgba(59, 130, 246, 0.1)',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '9999px',
                    }}
                  >
                    Panel Administrativo
                  </span>
                  <span style={{ fontSize: '1.75rem' }}>🔐</span>
                </div>

                <h2 style={{ fontSize: '1.6rem', fontWeight: 900, marginBottom: '0.75rem' }}>
                  Iniciar Sesión al SaaS
                </h2>
                <p style={{ color: 'var(--texto-suave)', fontSize: '0.95rem', lineHeight: 1.55, marginBottom: '1.5rem' }}>
                  Acceso para barberos y dueños de barberías. El barbero utiliza el formulario para agendar
                  clientes directos, bloquear descansos y enviar las citas a su Google Calendar.
                </p>
              </div>

              <div>
                <Link
                  href="/login"
                  className="boton-secundario"
                  style={{
                    width: '100%',
                    padding: '1rem',
                    fontSize: '1rem',
                    borderRadius: '12px',
                    textAlign: 'center',
                    background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                    color: '#ffffff',
                    border: '0',
                    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)',
                  }}
                >
                  Iniciar Sesión al SaaS 🔐
                </Link>
                <div style={{ textAlign: 'center', marginTop: '0.65rem', fontSize: '0.75rem', color: 'var(--texto-apagado)' }}>
                  Acceso por roles: Dueño (Parametrización) y Barbero (Agenda)
                </div>
              </div>
            </div>
          </div>

          {/* Cómo Funciona el Agendamiento & Google Calendar */}
          <div
            className="tarjeta-premium"
            style={{
              padding: '1.75rem 2rem',
              textAlign: 'left',
              display: 'grid',
              gap: '1.25rem',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              background: 'rgba(20, 20, 24, 0.6)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
              <span style={{ fontSize: '1.5rem' }}>1️⃣</span>
              <div>
                <strong style={{ display: 'block', fontSize: '0.95rem', color: 'var(--texto)' }}>Formulario de Agendamiento</strong>
                <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  El barbero o cliente ingresan datos, servicio y horario.
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
              <span style={{ fontSize: '1.5rem' }}>2️⃣</span>
              <div>
                <strong style={{ display: 'block', fontSize: '0.95rem', color: 'var(--texto)' }}>Notificación por Correo</strong>
                <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  El usuario recibe su confirmación con botón Google Calendar y .ics.
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
              <span style={{ fontSize: '1.5rem' }}>3️⃣</span>
              <div>
                <strong style={{ display: 'block', fontSize: '0.95rem', color: 'var(--texto)' }}>Google Calendar para Barbero</strong>
                <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  El barbero añade el espacio con un clic a su propio calendario.
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
              <span style={{ fontSize: '1.5rem' }}>4️⃣</span>
              <div>
                <strong style={{ display: 'block', fontSize: '0.95rem', color: 'var(--texto)' }}>Cero Colisiones</strong>
                <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  Bloqueo atómico PostgreSQL para evitar citas duplicadas.
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Conciso */}
      <footer
        style={{
          borderTop: '1px solid var(--borde)',
          padding: '1.5rem 0',
          fontSize: '0.85rem',
          color: 'var(--texto-apagado)',
          position: 'relative',
          zIndex: 10,
        }}
      >
        <div
          className="contenedor"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <div>
            <strong style={{ color: 'var(--texto-suave)' }}>BarberFlow</strong> — Sistema Multi-Tenant para Barberías
          </div>
          <div style={{ display: 'flex', gap: '1.25rem' }}>
            <Link href="/barberia-demo" style={{ color: 'var(--texto-suave)' }}>
              Reservas Demo
            </Link>
            <Link href="/login" style={{ color: 'var(--texto-suave)' }}>
              Iniciar Sesión
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { iniciarSesionAction } from '@/backend/actions/auth.action';

export default function PaginaLogin() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const resultado = await iniciarSesionAction({
          correo,
          contrasena,
        });

        if (!resultado.ok) {
          setError(resultado.error);
          return;
        }

        router.push(resultado.redirectTo);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Ocurrió un error inesperado al iniciar sesión. Inténtalo nuevamente.',
        );
      }
    });
  };

  const rellenarCredencial = (emailDemo: string, passDemo: string) => {
    setCorreo(emailDemo);
    setContrasena(passDemo);
    setError(null);
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem 1rem',
        position: 'relative',
      }}
    >
      {/* Glow aura de fondo */}
      <div
        style={{
          position: 'absolute',
          top: '25%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '500px',
          height: '350px',
          background: 'radial-gradient(circle, rgba(245, 158, 11, 0.12) 0%, transparent 70%)',
          filter: 'blur(50px)',
          pointerEvents: 'none',
        }}
      />

      <div style={{ width: '100%', maxWidth: '440px', position: 'relative', zIndex: 1 }}>
        <div style={{ marginBottom: '1.75rem', textAlign: 'center' }}>
          <Link
            href="/"
            style={{
              fontSize: '0.875rem',
              color: 'var(--texto-suave)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              marginBottom: '1.25rem',
              textDecoration: 'none',
            }}
          >
            ← Volver al sitio principal
          </Link>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              color: '#09090b',
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 0.75rem auto',
              fontSize: '1.25rem',
              boxShadow: '0 0 25px rgba(245, 158, 11, 0.35)',
            }}
          >
            ✂️
          </div>
          <h1 style={{ margin: 0, fontSize: '1.85rem', fontWeight: 900, letterSpacing: '-0.02em' }}>
            Barber<span style={{ color: 'var(--acento)' }}>Flow</span>
          </h1>
          <p style={{ color: 'var(--texto-suave)', margin: '0.35rem 0 0 0', fontSize: '0.95rem' }}>
            Acceso unificado para el equipo de la barbería
          </p>
        </div>

        <div className="tarjeta-premium" style={{ padding: '2.25rem' }}>
          {error && (
            <div
              role="alert"
              style={{
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                color: '#fca5a5',
                padding: '0.9rem 1rem',
                borderRadius: '10px',
                marginBottom: '1.5rem',
                fontSize: '0.875rem',
                lineHeight: 1.4,
              }}
            >
              <strong>Error:</strong> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="formulario" style={{ maxWidth: '100%' }}>
            <label>
              <span>Correo electrónico</span>
              <input
                name="correo"
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="tu-correo@barberia.com"
                autoComplete="email"
                disabled={isPending}
                required
              />
            </label>

            <label>
              <span>Contraseña</span>
              <input
                name="contrasena"
                type="password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
                disabled={isPending}
                required
              />
            </label>

            <button
              type="submit"
              disabled={isPending}
              className="boton-primario"
              style={{
                width: '100%',
                marginTop: '0.5rem',
                padding: '0.9rem',
                opacity: isPending ? 0.7 : 1,
                cursor: isPending ? 'not-allowed' : 'pointer',
              }}
            >
              {isPending ? 'Iniciando sesión...' : 'Ingresar al Panel'}
            </button>
          </form>

          {/* Accesos rápidos sólo con los roles de negocio (Dueño y Barbero) */}
          <div
            style={{
              marginTop: '2rem',
              paddingTop: '1.5rem',
              borderTop: '1px solid var(--borde)',
            }}
          >
            <span
              style={{
                fontSize: '0.75rem',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--texto-apagado)',
                display: 'block',
                marginBottom: '0.75rem',
                fontWeight: 700,
                textAlign: 'center',
              }}
            >
              Accesos rápidos de prueba:
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
              <button
                type="button"
                onClick={() => rellenarCredencial('dueno@barberia.com', 'Dueno123!')}
                disabled={isPending}
                style={{
                  fontSize: '0.8rem',
                  padding: '0.55rem',
                  background: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid var(--acento-borde)',
                  color: 'var(--acento-brillante)',
                  fontWeight: 600,
                  borderRadius: '8px',
                }}
              >
                Dueño (Demo)
              </button>
              <button
                type="button"
                onClick={() => rellenarCredencial('barbero@barberia.com', 'Barbero123!')}
                disabled={isPending}
                style={{
                  fontSize: '0.8rem',
                  padding: '0.55rem',
                  background: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  color: '#38bdf8',
                  fontWeight: 600,
                  borderRadius: '8px',
                }}
              >
                Barbero (Demo)
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

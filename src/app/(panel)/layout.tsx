import Link from 'next/link';
import type { ReactNode } from 'react';
import { obtenerSesionActual } from '@/backend/auth/session';
import { cerrarSesionAction } from '@/backend/actions/auth.action';

export default async function LayoutPanel({
  children,
}: Readonly<{ children: ReactNode }>) {
  const sesion = await obtenerSesionActual();
  const rol = sesion?.rol;

  return (
    <div className="panel">
      <aside className="panel-nav">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '6px',
              background: 'var(--acento)',
              color: '#09090b',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.85rem',
            }}
          >
            BF
          </div>
          <strong>BarberFlow</strong>
        </div>

        {sesion && (
          <div
            style={{
              padding: '0.75rem',
              borderRadius: '8px',
              background: 'var(--superficie)',
              border: '1px solid var(--borde)',
              fontSize: '0.85rem',
            }}
          >
            <div
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                color:
                  rol === 'SUPERADMIN'
                    ? '#f87171'
                    : rol === 'OWNER'
                      ? 'var(--acento)'
                      : '#60a5fa',
                letterSpacing: '0.05em',
                marginBottom: '0.2rem',
              }}
            >
              {rol}
            </div>
            <div
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                color: 'var(--texto)',
              }}
              title={sesion.correo}
            >
              {sesion.correo}
            </div>
          </div>
        )}

        <nav>
          {rol === 'SUPERADMIN' && (
            <Link href="/dashboard/admin">Panel Superadmin</Link>
          )}

          {(rol === 'SUPERADMIN' || rol === 'OWNER') && (
            <>
              <Link href="/dashboard/negocio">Mi Negocio</Link>
              <Link href="/dashboard/servicios">Servicios</Link>
            </>
          )}

          <Link href="/dashboard/agenda">Agenda</Link>
        </nav>

        <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--borde)' }}>
          <form action={cerrarSesionAction}>
            <button
              type="submit"
              style={{
                width: '100%',
                background: 'transparent',
                border: '1px solid var(--borde)',
                color: 'var(--texto-suave)',
                fontWeight: 500,
                fontSize: '0.875rem',
                padding: '0.5rem 0.75rem',
              }}
            >
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>
      <main className="panel-contenido">{children}</main>
    </div>
  );
}

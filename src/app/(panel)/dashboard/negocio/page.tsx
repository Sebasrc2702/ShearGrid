import Link from 'next/link';
import { and, eq } from 'drizzle-orm';
import { db } from '@/backend/db';
import { servicios, tenants, usuarios } from '@/backend/db/schema';
import { obtenerSesionActual } from '@/backend/auth/session';

export const dynamic = 'force-dynamic';

export default async function PaginaDashboardNegocio() {
  const sesion = await obtenerSesionActual();

  let datosTenant = null;
  let equipoBarberos: { id: string; nombreCompleto: string; correo: string; fotoUrl: string | null }[] = [];
  let listaServicios: { id: string; nombre: string; duracionMinutos: number; precioReferencial: string }[] = [];

  if (sesion?.tenantId) {
    const [t] = await db
      .select({
        id: tenants.id,
        nombreComercial: tenants.nombreComercial,
        slugUrl: tenants.slugUrl,
        estadoCuenta: tenants.estadoCuenta,
        telefono: tenants.telefono,
        direccion: tenants.direccion,
      })
      .from(tenants)
      .where(eq(tenants.id, sesion.tenantId))
      .limit(1);

    datosTenant = t;

    equipoBarberos = await db
      .select({
        id: usuarios.id,
        nombreCompleto: usuarios.nombreCompleto,
        correo: usuarios.correo,
        fotoUrl: usuarios.fotoUrl,
      })
      .from(usuarios)
      .where(
        and(eq(usuarios.tenantId, sesion.tenantId), eq(usuarios.rol, 'BARBER')),
      );

    listaServicios = await db
      .select({
        id: servicios.id,
        nombre: servicios.nombre,
        duracionMinutos: servicios.duracionMinutos,
        precioReferencial: servicios.precioReferencial,
      })
      .from(servicios)
      .where(eq(servicios.tenantId, sesion.tenantId));
  }

  return (
    <>
      <div style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              background: 'var(--acento-suave)',
              border: '1px solid var(--acento-borde)',
              color: 'var(--acento-brillante)',
              padding: '0.25rem 0.75rem',
              borderRadius: '9999px',
            }}
          >
            Nivel Negocio • Owner
          </span>
          <span style={{ fontSize: '0.85rem', color: 'var(--texto-apagado)' }}>
            ID: {datosTenant?.slugUrl}
          </span>
        </div>

        <h1 style={{ margin: 0, fontSize: '2.5rem', fontWeight: 900, letterSpacing: '-0.03em' }}>
          {datosTenant ? datosTenant.nombreComercial : 'Mi Barbería'}
        </h1>
        <p style={{ color: 'var(--texto-suave)', margin: '0.4rem 0 0 0', fontSize: '1.05rem' }}>
          Centro de control comercial, parametrización de servicios y administración del equipo.
        </p>
      </div>

      {/* Métricas destacadas con diseño premium */}
      <div className="rejilla" style={{ marginBottom: '2.5rem' }}>
        <div className="tarjeta-premium">
          <div style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', fontWeight: 500 }}>
            Estado de Operación
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#4ade80', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#4ade80', display: 'inline-block' }} />
            {datosTenant?.estadoCuenta ?? 'ACTIVO'}
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--texto-suave)', marginTop: '0.75rem' }}>
            Portal público:{' '}
            <a
              href={`/${datosTenant?.slugUrl}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--acento-brillante)', fontWeight: 600 }}
            >
              /{datosTenant?.slugUrl} ↗
            </a>
          </div>
        </div>

        <div className="tarjeta-premium">
          <div style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', fontWeight: 500 }}>
            Servicios Parametrizados
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--acento)', marginTop: '0.35rem' }}>
            {listaServicios.length}
          </div>
          <div style={{ marginTop: '0.75rem' }}>
            <Link
              href="/dashboard/servicios"
              style={{ fontSize: '0.85rem', color: 'var(--acento)', fontWeight: 700 }}
            >
              Gestionar catálogo de servicios →
            </Link>
          </div>
        </div>

        <div className="tarjeta-premium">
          <div style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', fontWeight: 500 }}>
            Barberos Activos
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 900, color: '#38bdf8', marginTop: '0.35rem' }}>
            {equipoBarberos.length}
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--texto-suave)', marginTop: '0.75rem' }}>
            Asignados a turnos y reservas
          </div>
        </div>
      </div>

      {/* Banner de acceso directo a la Parametrización de Servicios */}
      <div
        className="tarjeta-premium"
        style={{
          background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(20, 20, 24, 0.9) 100%)',
          border: '1px solid var(--acento-borde)',
          padding: '1.75rem 2rem',
          marginBottom: '2.5rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.5rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
            <span style={{ fontSize: '1.2rem' }}>✂️</span>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
              Parametrización del Catálogo de Cortes & Servicios
            </h3>
          </div>
          <p style={{ margin: 0, color: 'var(--texto-suave)', fontSize: '0.925rem', maxWidth: '600px' }}>
            Agrega nuevos servicios, ajusta precios en pesos colombianos y define tiempos de corte. Cualquier
            cambio se actualiza inmediatamente en el portal público de tus clientes.
          </p>
        </div>
        <Link
          href="/dashboard/servicios"
          className="boton-primario"
          style={{ padding: '0.75rem 1.5rem', whiteSpace: 'nowrap' }}
        >
          Editar Catálogo de Servicios →
        </Link>
      </div>

      <div style={{ display: 'grid', gap: '2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))' }}>
        {/* Catálogo de Servicios Resumen */}
        <section className="tarjeta-premium">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0 }}>
              Servicios Activos ({listaServicios.length})
            </h2>
            <Link
              href="/dashboard/servicios"
              style={{ fontSize: '0.8rem', color: 'var(--acento)', fontWeight: 600 }}
            >
              + Agregar o Editar
            </Link>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--borde)', color: 'var(--texto-apagado)', textAlign: 'left' }}>
                <th style={{ padding: '0.6rem 0.5rem' }}>Servicio</th>
                <th style={{ padding: '0.6rem 0.5rem' }}>Duración</th>
                <th style={{ padding: '0.6rem 0.5rem', textAlign: 'right' }}>Tarifa</th>
              </tr>
            </thead>
            <tbody>
              {listaServicios.map((s) => (
                <tr key={s.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                  <td style={{ padding: '0.8rem 0.5rem', fontWeight: 600 }}>{s.nombre}</td>
                  <td style={{ padding: '0.8rem 0.5rem', color: 'var(--texto-suave)' }}>
                    ⏱ {s.duracionMinutos} min
                  </td>
                  <td style={{ padding: '0.8rem 0.5rem', textAlign: 'right', color: 'var(--acento-brillante)', fontWeight: 700 }}>
                    ${Number(s.precioReferencial).toLocaleString('es-CO')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Equipo de Barberos */}
        <section className="tarjeta-premium">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0 }}>
              Equipo de Barberos ({equipoBarberos.length})
            </h2>
          </div>

          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {equipoBarberos.map((barbero) => (
              <div
                key={barbero.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.85rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--borde)',
                }}
              >
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(56, 189, 248, 0.2))',
                    border: '1px solid var(--borde)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    color: 'var(--acento)',
                    fontSize: '1rem',
                  }}
                >
                  {barbero.nombreCompleto.charAt(0)}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{barbero.nombreCompleto}</div>
                  <div style={{ color: 'var(--texto-suave)', fontSize: '0.8rem' }}>{barbero.correo}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

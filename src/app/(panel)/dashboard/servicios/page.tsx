import { asc, eq } from 'drizzle-orm';
import { db } from '@/backend/db';
import { servicios, tenants } from '@/backend/db/schema';
import { obtenerSesionActual } from '@/backend/auth/session';
import { GestorServicios, type ServicioFila } from '@/frontend/components/servicios/gestor-servicios';

export const dynamic = 'force-dynamic';

export default async function PaginaServicios() {
  const sesion = await obtenerSesionActual();

  let listaServicios: ServicioFila[] = [];
  let nombreBarberia = 'Mi Barbería';
  let slugBarberia = '';

  if (sesion?.tenantId) {
    const [t] = await db
      .select({
        nombreComercial: tenants.nombreComercial,
        slugUrl: tenants.slugUrl,
      })
      .from(tenants)
      .where(eq(tenants.id, sesion.tenantId))
      .limit(1);

    if (t) {
      nombreBarberia = t.nombreComercial;
      slugBarberia = t.slugUrl;
    }

    const resServicios = await db
      .select({
        id: servicios.id,
        nombre: servicios.nombre,
        duracionMinutos: servicios.duracionMinutos,
        precioReferencial: servicios.precioReferencial,
      })
      .from(servicios)
      .where(eq(servicios.tenantId, sesion.tenantId))
      .orderBy(asc(servicios.nombre));

    listaServicios = resServicios.map((s) => ({
      ...s,
      precioReferencial: Number(s.precioReferencial),
    }));
  }

  return (
    <>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: 'var(--acento)',
              background: 'var(--acento-suave)',
              padding: '0.2rem 0.6rem',
              borderRadius: '9999px',
              border: '1px solid var(--acento-borde)',
            }}
          >
            Configuración Comercial
          </span>
          <span style={{ color: 'var(--texto-apagado)', fontSize: '0.85rem' }}>• {nombreBarberia}</span>
        </div>
        <h1 style={{ margin: 0, fontSize: '2.25rem', fontWeight: 900, letterSpacing: '-0.02em' }}>
          Parametrización de Servicios
        </h1>
        <p style={{ color: 'var(--texto-suave)', margin: '0.35rem 0 0 0', fontSize: '1rem' }}>
          Configura los cortes, tratamientos, duraciones y tarifas que tus clientes podrán reservar.
        </p>
      </div>

      <GestorServicios
        serviciosIniciales={listaServicios}
        nombreBarberia={nombreBarberia}
        slugBarberia={slugBarberia}
      />
    </>
  );
}

import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/backend/db';
import { servicios, tenants, usuarios } from '@/backend/db/schema';
import type {
  CatalogoPublico,
  ServicioPublico,
  TenantPublico,
} from '@/shared/reserva';

export async function obtenerTenantActivoPorSlug(
  slug: string,
): Promise<TenantPublico | null> {
  const [tenant] = await db
    .select({
      id: tenants.id,
      nombreComercial: tenants.nombreComercial,
      slugUrl: tenants.slugUrl,
      logoUrl: tenants.logoUrl,
      bannerUrl: tenants.bannerUrl,
      direccion: tenants.direccion,
      telefono: tenants.telefono,
    })
    .from(tenants)
    .where(and(eq(tenants.slugUrl, slug), eq(tenants.estadoCuenta, 'ACTIVO')))
    .limit(1);

  return tenant ?? null;
}

export async function obtenerCatalogoPublico(
  slug: string,
): Promise<CatalogoPublico | null> {
  const tenant = await obtenerTenantActivoPorSlug(slug);

  if (!tenant) {
    return null;
  }

  const serviciosBarberia = await db
    .select({
      id: servicios.id,
      nombre: servicios.nombre,
      duracionMinutos: servicios.duracionMinutos,
      precioReferencial: servicios.precioReferencial,
      descripcion: servicios.descripcion,
      categoria: servicios.categoria,
      popular: servicios.popular,
    })
    .from(servicios)
    .where(eq(servicios.tenantId, tenant.id))
    .orderBy(asc(servicios.nombre));

  const barberosBarberia = await db
    .select({
      id: usuarios.id,
      nombreCompleto: usuarios.nombreCompleto,
      fotoUrl: usuarios.fotoUrl,
    })
    .from(usuarios)
    .where(
      and(eq(usuarios.tenantId, tenant.id), eq(usuarios.rol, 'BARBER')),
    )
    .orderBy(asc(usuarios.nombreCompleto));

  const catalogoServicios: ServicioPublico[] = serviciosBarberia.map(
    (servicio) => ({
      ...servicio,
      precioReferencial: Number(servicio.precioReferencial),
    }),
  );

  return {
    tenant,
    servicios: catalogoServicios,
    barberos: barberosBarberia,
  };
}

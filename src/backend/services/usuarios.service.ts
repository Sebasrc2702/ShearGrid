import 'server-only';
import { count, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/backend/db';
import { citas, tenants, usuarios } from '@/backend/db/schema';
import type { RolUsuario, EstadoCuenta } from '@/shared/enums';

export interface UsuarioConTenant {
  id: string;
  nombreCompleto: string;
  correo: string;
  rol: RolUsuario;
  fotoUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  tenantId: string | null;
  tenantNombre: string | null;
  tenantSlug: string | null;
  tenantEstado: EstadoCuenta | null;
}

export interface MetricasSaaS {
  totalUsuarios: number;
  totalSuperadmins: number;
  totalDuenos: number;
  totalBarberos: number;
  totalTenants: number;
  tenantsActivos: number;
  tenantsPausados: number;
  tenantsSuspendidos: number;
  totalCitas: number;
}

/**
 * Obtiene la lista completa de usuarios que ingresan al SaaS,
 * con la información de su tenant asociado y ordenados por última actividad.
 */
export async function obtenerUsuariosSaaS(): Promise<UsuarioConTenant[]> {
  const lista = await db
    .select({
      id: usuarios.id,
      nombreCompleto: usuarios.nombreCompleto,
      correo: usuarios.correo,
      rol: usuarios.rol,
      fotoUrl: usuarios.fotoUrl,
      createdAt: usuarios.createdAt,
      updatedAt: usuarios.updatedAt,
      tenantId: usuarios.tenantId,
      tenantNombre: tenants.nombreComercial,
      tenantSlug: tenants.slugUrl,
      tenantEstado: tenants.estadoCuenta,
    })
    .from(usuarios)
    .leftJoin(tenants, eq(usuarios.tenantId, tenants.id))
    .orderBy(desc(usuarios.updatedAt));

  return lista as UsuarioConTenant[];
}

/**
 * Obtiene métricas en tiempo real de los usuarios y tenants registrados en el sistema.
 */
export async function obtenerMetricasSaaS(): Promise<MetricasSaaS> {
  const [metricasUsuarios] = await db
    .select({
      total: count(usuarios.id),
      superadmins: count(sql`CASE WHEN ${usuarios.rol} = 'SUPERADMIN' THEN 1 END`),
      duenos: count(sql`CASE WHEN ${usuarios.rol} = 'OWNER' THEN 1 END`),
      barberos: count(sql`CASE WHEN ${usuarios.rol} = 'BARBER' THEN 1 END`),
    })
    .from(usuarios);

  const [metricasTenants] = await db
    .select({
      total: count(tenants.id),
      activos: count(sql`CASE WHEN ${tenants.estadoCuenta} = 'ACTIVO' THEN 1 END`),
      pausados: count(sql`CASE WHEN ${tenants.estadoCuenta} = 'PAUSADO' THEN 1 END`),
      suspendidos: count(sql`CASE WHEN ${tenants.estadoCuenta} = 'SUSPENDIDO' THEN 1 END`),
    })
    .from(tenants);

  const [metricasCitas] = await db
    .select({
      total: count(citas.id),
    })
    .from(citas);

  return {
    totalUsuarios: Number(metricasUsuarios?.total ?? 0),
    totalSuperadmins: Number(metricasUsuarios?.superadmins ?? 0),
    totalDuenos: Number(metricasUsuarios?.duenos ?? 0),
    totalBarberos: Number(metricasUsuarios?.barberos ?? 0),
    totalTenants: Number(metricasTenants?.total ?? 0),
    tenantsActivos: Number(metricasTenants?.activos ?? 0),
    tenantsPausados: Number(metricasTenants?.pausados ?? 0),
    tenantsSuspendidos: Number(metricasTenants?.suspendidos ?? 0),
    totalCitas: Number(metricasCitas?.total ?? 0),
  };
}


import { pool } from '../config/db';
import { hashPassword } from '../utils/hash';
import { invalidateSessionUser } from '../services/sessionUser.service';
import type { Consultor } from '../services/agenda.service';
import { SedeModel } from './sede.model';

const LONGITUD_MINIMA_CONTRASENA = 8;

/** Dato inválido enviado desde el formulario de barberías: se responde 400 con este mensaje. */
export class AdminInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AdminInputError';
  }
}

export interface TenantCreateOrUpdatePayload {
  nombre_comercial: string;
  slug_url: string;
  direccion?: string | null;
  telefono?: string | null;
  descripcion?: string | null;
  logo_url?: string | null;
  banner_url?: string | null;
  estado_cuenta?: 'ACTIVO' | 'PAUSADO' | 'SUSPENDIDO';
  es_franquicia?: boolean;
  max_sedes?: number;
  // Vinculación o creación de administrador inicial (OWNER)
  admin_usuario_id?: string | null;
  usuario_id?: string | null;
  owner_id?: string | null;
  admin_nombre?: string | null;
  admin_correo?: string | null;
  admin_contrasena?: string | null;
}

function normalizarSlugTenant(rawSlug: string): string {
  const limpio = String(rawSlug || '')
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!limpio || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(limpio)) {
    throw new AdminInputError(
      'El Slug URL debe contener únicamente letras minúsculas, números y guiones (ej. barberia-elite).'
    );
  }
  return limpio.slice(0, 100);
}

function normalizarTelefonoTenant(rawTelefono?: string | null): string | null {
  if (rawTelefono === undefined || rawTelefono === null) return null;
  const limpio = String(rawTelefono)
    .trim()
    .replace(/[^0-9+() -]/g, '')
    .trim();
  if (!limpio) return null;
  if (limpio.length < 7 || limpio.length > 30) {
    throw new AdminInputError(
      'El teléfono de contacto debe tener entre 7 y 30 caracteres (solo números, +, espacios o guiones).'
    );
  }
  return limpio;
}

export class AdminModel {
  static async getAllTenants() {
    await SedeModel.ensureSchemaReady();
    const { rows } = await pool.query(`
      SELECT 
        t.id, t.nombre_comercial, t.slug_url, t.estado_cuenta,
        t.direccion, t.telefono, t.descripcion, t.logo_url, t.banner_url,
        COALESCE(t.es_franquicia, false) AS es_franquicia,
        COALESCE(t.max_sedes, 1)::int AS max_sedes,
        t.created_at, t.updated_at,
        COUNT(DISTINCT u.id) FILTER (WHERE u.rol = 'BARBER') AS total_barberos,
        COUNT(DISTINCT s.id) AS total_servicios,
        COUNT(DISTINCT c.id) AS total_citas,
        (SELECT COUNT(*)::int FROM public.sedes sd WHERE sd.tenant_id = t.id AND UPPER(sd.estado) = 'ACTIVO') AS total_sedes,
        adm.id AS admin_id,
        adm.nombre_completo AS admin_nombre,
        adm.correo AS admin_correo
      FROM tenants t
      LEFT JOIN usuarios u ON t.id = u.tenant_id
      LEFT JOIN servicios s ON t.id = s.tenant_id
      LEFT JOIN citas c ON t.id = c.tenant_id
      LEFT JOIN LATERAL (
        SELECT u2.id, u2.nombre_completo, u2.correo
        FROM usuarios u2
        WHERE u2.tenant_id = t.id
          AND UPPER(COALESCE(u2.rol, '')) IN ('OWNER', 'ADMIN')
        ORDER BY (UPPER(COALESCE(u2.rol, '')) = 'OWNER') DESC, u2.updated_at DESC NULLS LAST, u2.created_at DESC
        LIMIT 1
      ) adm ON TRUE
      GROUP BY t.id, adm.id, adm.nombre_completo, adm.correo
      ORDER BY t.created_at DESC
    `);
    return rows;
  }

  static async updateTenantEstado(id: string, estado_cuenta: 'ACTIVO' | 'PAUSADO' | 'SUSPENDIDO') {
    const { rows } = await pool.query(`
      UPDATE tenants
      SET estado_cuenta = $1::estado_cuenta_enum, updated_at = clock_timestamp()
      WHERE id = $2
      RETURNING id, nombre_comercial, slug_url, estado_cuenta, updated_at
    `, [estado_cuenta, id]);
    return rows[0] || null;
  }

  private static async resolveOwnerRoleId(client: any): Promise<number> {
    const { rows } = await client.query(
      `SELECT id FROM roles WHERE UPPER(nombre) IN ('OWNER', 'ADMIN', 'ADMINISTRADOR') ORDER BY (UPPER(nombre) = 'OWNER') DESC, id ASC LIMIT 1`
    );
    return rows[0]?.id ? Number(rows[0].id) : 2;
  }

  private static async resolveBarberRoleId(client: any): Promise<number> {
    const { rows } = await client.query(
      `SELECT id FROM roles WHERE UPPER(nombre) IN ('BARBER', 'BARBERO') ORDER BY id ASC LIMIT 1`
    );
    return rows[0]?.id ? Number(rows[0].id) : 3;
  }

  /**
   * Reasigna un usuario existente como OWNER de `tenantId`, migrando de forma segura
   * sus horarios para no violar la llave foránea compuesta `fk_horarios_usuario_tenant`
   * y degradando a BARBER cualquier OWNER anterior de la misma barbería.
   */
  private static async assignExistingUserAsTenantOwner(
    client: Consultor,
    tenantId: string,
    userId: string,
    ownerRoleId: number,
    extraUpdates?: { nombre_completo?: string; contrasena_hash?: string | null }
  ): Promise<{ id: string; nombre_completo: string; correo: string } | null> {
    await this.asegurarNoEsSuperAdmin(client, 'id::text = $1', userId);

    const { rows: prevHorarios } = await client.query(
      `SELECT dia_semana, hora_inicio::text, hora_fin::text, pausa_inicio::text, pausa_fin::text
       FROM horarios_barbero
       WHERE usuario_id::text = $1 AND tenant_id <> $2::uuid`,
      [userId, tenantId]
    );

    if (prevHorarios.length > 0) {
      await client.query(
        `DELETE FROM horarios_barbero WHERE usuario_id::text = $1 AND tenant_id <> $2::uuid`,
        [userId, tenantId]
      );
    }

    // Si había otro OWNER en esta barbería, pasarlo a BARBER para que el nuevo quede como titular único
    const barberRoleId = await this.resolveBarberRoleId(client);
    await client.query(
      `UPDATE usuarios
       SET rol = 'BARBER',
           id_rol = $1,
           updated_at = clock_timestamp()
       WHERE tenant_id = $2::uuid
         AND id::text <> $3
         AND UPPER(COALESCE(rol, '')) IN ('OWNER', 'ADMIN')`,
      [barberRoleId, tenantId, userId]
    );

    const { rows } = await client.query(
      `UPDATE usuarios
       SET nombre_completo = COALESCE($1, nombre_completo),
           contrasena_hash = COALESCE($2, contrasena_hash),
           tenant_id = $3::uuid,
           rol = 'OWNER',
           id_rol = $4,
           estado = 'ACTIVO',
           updated_at = clock_timestamp()
       WHERE id::text = $5
       RETURNING id, nombre_completo, correo`,
      [
        extraUpdates?.nombre_completo || null,
        extraUpdates?.contrasena_hash || null,
        tenantId,
        ownerRoleId,
        userId,
      ]
    );

    // Restaurar los horarios semanales del profesional bajo su nueva barbería
    for (const h of prevHorarios) {
      await client.query(
        `INSERT INTO horarios_barbero (tenant_id, usuario_id, dia_semana, hora_inicio, hora_fin, pausa_inicio, pausa_fin)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7)
         ON CONFLICT DO NOTHING`,
        [tenantId, userId, h.dia_semana, h.hora_inicio, h.hora_fin, h.pausa_inicio || null, h.pausa_fin || null]
      );
    }

    if (rows[0]) {
      invalidateSessionUser(String(rows[0].id));
    }
    return rows[0] || null;
  }

  private static async linkOrCreateTenantAdmin(
    client: Consultor,
    tenantId: string,
    data: TenantCreateOrUpdatePayload
  ): Promise<{ id: string; nombre_completo: string; correo: string } | null> {
    const ownerRoleId = await this.resolveOwnerRoleId(client);

    const targetAdminUserId =
      data.admin_usuario_id || data.usuario_id || data.owner_id || null;

    // Opción A: Vincular un usuario existente por su ID (nunca la cuenta del SUPERADMIN)
    if (targetAdminUserId && String(targetAdminUserId).trim() !== '') {
      const userId = String(targetAdminUserId).trim();
      return this.assignExistingUserAsTenantOwner(client, tenantId, userId, ownerRoleId);
    }

    // Opción B: Crear o actualizar un usuario administrador por correo
    const adminCorreo = (data.admin_correo || '').trim().toLowerCase();
    const adminNombre = (data.admin_nombre || '').trim();
    const adminPass = (data.admin_contrasena || '').trim();

    if (!adminCorreo || !adminNombre) {
      return null;
    }

    if (adminPass && adminPass.length < LONGITUD_MINIMA_CONTRASENA) {
      throw new AdminInputError(
        `La contraseña del administrador debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres.`
      );
    }

    const { rows: existing } = await client.query(
      `SELECT id FROM usuarios WHERE LOWER(correo) = $1 LIMIT 1`,
      [adminCorreo]
    );

    if (existing.length > 0) {
      const userId = String(existing[0].id);
      return this.assignExistingUserAsTenantOwner(client, tenantId, userId, ownerRoleId, {
        nombre_completo: adminNombre,
        contrasena_hash: adminPass ? hashPassword(adminPass) : null,
      });
    }

    // Usuario nuevo: la contraseña es obligatoria
    if (!adminPass) {
      throw new AdminInputError(
        'Para crear el administrador de la barbería debes indicar una contraseña de al menos 8 caracteres.'
      );
    }

    // Si había otro OWNER en esta barbería, pasarlo a BARBER
    const barberRoleId = await this.resolveBarberRoleId(client);
    await client.query(
      `UPDATE usuarios
       SET rol = 'BARBER',
           id_rol = $1,
           updated_at = clock_timestamp()
       WHERE tenant_id = $2::uuid
         AND UPPER(COALESCE(rol, '')) IN ('OWNER', 'ADMIN')`,
      [barberRoleId, tenantId]
    );

    const { rows } = await client.query(
      `INSERT INTO usuarios (nombre_completo, correo, contrasena_hash, id_rol, rol, tenant_id, estado)
       VALUES ($1, $2, $3, $4, 'OWNER', $5, 'ACTIVO')
       RETURNING id, nombre_completo, correo`,
      [adminNombre, adminCorreo, hashPassword(adminPass), ownerRoleId, tenantId]
    );
    return rows[0] || null;
  }

  /** Impide convertir la cuenta del SUPERADMIN en dueño de una barbería (perdería el acceso global). */
  private static async asegurarNoEsSuperAdmin(client: Consultor, condicion: string, valor: string): Promise<void> {
    const { rows } = await client.query(
      `SELECT 1 FROM usuarios
       WHERE ${condicion}
         AND (UPPER(COALESCE(rol::text, '')) = 'SUPERADMIN' OR id_rol = 1)
       LIMIT 1`,
      [valor]
    );
    if (rows.length > 0) {
      throw new AdminInputError('La cuenta del superadministrador no puede asignarse como dueño de una barbería.');
    }
  }

  static async createTenant(data: TenantCreateOrUpdatePayload) {
    await SedeModel.ensureSchemaReady();
    const nombreLimpio = String(data.nombre_comercial || '').trim();
    if (!nombreLimpio) {
      throw new AdminInputError('El nombre comercial de la barbería es obligatorio.');
    }
    const slugLimpio = normalizarSlugTenant(data.slug_url);
    const telefonoLimpio = normalizarTelefonoTenant(data.telefono);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query(
        `INSERT INTO tenants (nombre_comercial, slug_url, direccion, telefono, descripcion, logo_url, banner_url, estado_cuenta, es_franquicia, max_sedes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::estado_cuenta_enum, 'ACTIVO'::estado_cuenta_enum), COALESCE($9::boolean, false), COALESCE($10::int, 1))
         RETURNING id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, descripcion, logo_url, banner_url, es_franquicia, max_sedes, created_at, updated_at`,
        [
          nombreLimpio,
          slugLimpio,
          data.direccion ? data.direccion.trim() : null,
          telefonoLimpio,
          data.descripcion ? data.descripcion.trim() : null,
          data.logo_url ? data.logo_url.trim() : null,
          data.banner_url ? data.banner_url.trim() : null,
          data.estado_cuenta || 'ACTIVO',
          data.es_franquicia !== undefined ? Boolean(data.es_franquicia) : false,
          data.max_sedes !== undefined ? Math.max(1, Number(data.max_sedes)) : 1,
        ]
      );
      const createdTenant = rows[0];

      // Auto-crear la primera fila en sedes con es_principal = true
      await client.query(
        `INSERT INTO public.sedes (tenant_id, nombre, direccion, telefono, es_principal, estado)
         VALUES ($1::uuid, 'Sede Principal', $2, $3, true, 'ACTIVO')
         ON CONFLICT DO NOTHING`,
        [createdTenant.id, data.direccion ? data.direccion.trim() : null, telefonoLimpio]
      );

      const linkedAdmin = await this.linkOrCreateTenantAdmin(client, createdTenant.id, data);

      await client.query('COMMIT');
      return {
        ...createdTenant,
        admin_id: linkedAdmin?.id || null,
        admin_nombre: linkedAdmin?.nombre_completo || null,
        admin_correo: linkedAdmin?.correo || null,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async updateTenant(id: string, data: Partial<TenantCreateOrUpdatePayload>) {
    await SedeModel.ensureSchemaReady();
    const nombreLimpio = data.nombre_comercial ? String(data.nombre_comercial).trim() : '';
    if (!nombreLimpio) {
      throw new AdminInputError('El nombre comercial de la barbería es obligatorio.');
    }
    const slugLimpio = normalizarSlugTenant(String(data.slug_url || ''));
    const telefonoLimpio = normalizarTelefonoTenant(data.telefono);

    const hasLogoField = data.logo_url !== undefined;
    const hasBannerField = data.banner_url !== undefined;
    const hasFranquiciaField = data.es_franquicia !== undefined;
    const hasMaxSedesField = data.max_sedes !== undefined;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query(
        `UPDATE tenants
         SET nombre_comercial = $1,
             slug_url = $2,
             direccion = $3,
             telefono = $4,
             descripcion = $5,
             logo_url = CASE WHEN $6::boolean THEN $7 ELSE logo_url END,
             banner_url = CASE WHEN $8::boolean THEN $9 ELSE banner_url END,
             estado_cuenta = COALESCE($10::estado_cuenta_enum, estado_cuenta),
             es_franquicia = CASE WHEN $12::boolean THEN $13::boolean ELSE es_franquicia END,
             max_sedes = CASE WHEN $14::boolean THEN $15::int ELSE max_sedes END,
             updated_at = clock_timestamp()
         WHERE id = $11::uuid
         RETURNING id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, descripcion, logo_url, banner_url, es_franquicia, max_sedes, created_at, updated_at`,
        [
          nombreLimpio,
          slugLimpio,
          data.direccion !== undefined && data.direccion ? data.direccion.trim() : null,
          telefonoLimpio,
          data.descripcion !== undefined && data.descripcion ? data.descripcion.trim() : null,
          hasLogoField,
          hasLogoField && data.logo_url ? data.logo_url.trim() : null,
          hasBannerField,
          hasBannerField && data.banner_url ? data.banner_url.trim() : null,
          data.estado_cuenta || null,
          id,
          hasFranquiciaField,
          hasFranquiciaField ? Boolean(data.es_franquicia) : false,
          hasMaxSedesField,
          hasMaxSedesField ? Math.max(1, Number(data.max_sedes)) : 1,
        ]
      );

      if (rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      const updatedTenant = rows[0];
      const linkedAdmin = await this.linkOrCreateTenantAdmin(client, id, data as TenantCreateOrUpdatePayload);

      await client.query('COMMIT');
      return {
        ...updatedTenant,
        ...(linkedAdmin
          ? {
              admin_id: linkedAdmin.id,
              admin_nombre: linkedAdmin.nombre_completo,
              admin_correo: linkedAdmin.correo,
            }
          : {}),
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

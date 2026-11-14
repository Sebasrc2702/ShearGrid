import { pool } from '../config/db';
import { hashPassword } from '../utils/hash';
import { invalidateSessionUser } from '../services/sessionUser.service';
import type { Consultor } from '../services/agenda.service';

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
  // Vinculación o creación de administrador inicial (OWNER)
  admin_usuario_id?: string | null;
  admin_nombre?: string | null;
  admin_correo?: string | null;
  admin_contrasena?: string | null;
}

export class AdminModel {
  static async getAllTenants() {
    const { rows } = await pool.query(`
      SELECT 
        t.id, t.nombre_comercial, t.slug_url, t.estado_cuenta,
        t.direccion, t.telefono, t.descripcion, t.logo_url, t.banner_url,
        t.created_at, t.updated_at,
        COUNT(DISTINCT u.id) FILTER (WHERE u.rol = 'BARBER') AS total_barberos,
        COUNT(DISTINCT s.id) AS total_servicios,
        COUNT(DISTINCT c.id) AS total_citas,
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
        ORDER BY (UPPER(COALESCE(u2.rol, '')) = 'OWNER') DESC, u2.created_at ASC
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
      SET estado_cuenta = $1, updated_at = clock_timestamp()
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

  private static async linkOrCreateTenantAdmin(
    client: Consultor,
    tenantId: string,
    data: TenantCreateOrUpdatePayload
  ): Promise<{ id: string; nombre_completo: string; correo: string } | null> {
    const ownerRoleId = await this.resolveOwnerRoleId(client);

    // Opción A: Vincular un usuario existente por su ID (nunca la cuenta del SUPERADMIN)
    if (data.admin_usuario_id && String(data.admin_usuario_id).trim() !== '') {
      const userId = String(data.admin_usuario_id).trim();
      await this.asegurarNoEsSuperAdmin(client, 'id::text = $1', userId);
      const { rows } = await client.query(
        `UPDATE usuarios
         SET tenant_id = $1,
             rol = 'OWNER',
             id_rol = $2,
             estado = 'ACTIVO',
             updated_at = clock_timestamp()
         WHERE id::text = $3
         RETURNING id, nombre_completo, correo`,
        [tenantId, ownerRoleId, userId]
      );
      if (rows[0]) invalidateSessionUser(String(rows[0].id));
      return rows[0] || null;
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
      await this.asegurarNoEsSuperAdmin(client, 'id::text = $1', userId);
      // Si se escribió contraseña se reemplaza; si no, se conserva la actual
      const { rows } = await client.query(
        `UPDATE usuarios
         SET nombre_completo = $1,
             contrasena_hash = COALESCE($2, contrasena_hash),
             tenant_id = $3,
             rol = 'OWNER',
             id_rol = $4,
             estado = 'ACTIVO',
             updated_at = clock_timestamp()
         WHERE id::text = $5
         RETURNING id, nombre_completo, correo`,
        [adminNombre, adminPass ? hashPassword(adminPass) : null, tenantId, ownerRoleId, userId]
      );
      invalidateSessionUser(userId);
      return rows[0] || null;
    }

    // Usuario nuevo: la contraseña es obligatoria (ya no hay contraseña por defecto)
    if (!adminPass) {
      throw new AdminInputError(
        'Para crear el administrador de la barbería debes indicar una contraseña de al menos 8 caracteres.'
      );
    }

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
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query(
        `INSERT INTO tenants (nombre_comercial, slug_url, direccion, telefono, descripcion, logo_url, banner_url, estado_cuenta)
         VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8, 'ACTIVO'))
         RETURNING id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, descripcion, logo_url, banner_url, created_at, updated_at`,
        [
          data.nombre_comercial,
          data.slug_url,
          data.direccion || null,
          data.telefono || null,
          data.descripcion || null,
          data.logo_url || null,
          data.banner_url || null,
          data.estado_cuenta || 'ACTIVO',
        ]
      );
      const createdTenant = rows[0];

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
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query(
        `UPDATE tenants
         SET nombre_comercial = COALESCE($1, nombre_comercial),
             slug_url = COALESCE($2, slug_url),
             direccion = $3,
             telefono = $4,
             descripcion = $5,
             logo_url = COALESCE($6, logo_url),
             banner_url = COALESCE($7, banner_url),
             estado_cuenta = COALESCE($8, estado_cuenta),
             updated_at = clock_timestamp()
         WHERE id = $9
         RETURNING id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, descripcion, logo_url, banner_url, created_at, updated_at`,
        [
          data.nombre_comercial ? data.nombre_comercial.trim() : null,
          data.slug_url ? data.slug_url.trim().toLowerCase() : null,
          data.direccion !== undefined ? data.direccion || null : null,
          data.telefono !== undefined ? data.telefono || null : null,
          data.descripcion !== undefined ? data.descripcion || null : null,
          data.logo_url !== undefined ? data.logo_url || null : null,
          data.banner_url !== undefined ? data.banner_url || null : null,
          data.estado_cuenta || null,
          id,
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

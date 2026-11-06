import { pool } from '../config/db';

export class AdminModel {
  static async getAllTenants() {
    const { rows } = await pool.query(`
      SELECT 
        t.id, t.nombre_comercial, t.slug_url, t.estado_cuenta,
        t.direccion, t.telefono, t.logo_url, t.banner_url,
        t.created_at, t.updated_at,
        COUNT(DISTINCT u.id) FILTER (WHERE u.rol = 'BARBER') AS total_barberos,
        COUNT(DISTINCT s.id) AS total_servicios,
        COUNT(DISTINCT c.id) AS total_citas
      FROM tenants t
      LEFT JOIN usuarios u ON t.id = u.tenant_id
      LEFT JOIN servicios s ON t.id = s.tenant_id
      LEFT JOIN citas c ON t.id = c.tenant_id
      GROUP BY t.id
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

  static async createTenant(data: {
    nombre_comercial: string;
    slug_url: string;
    direccion?: string;
    telefono?: string;
  }) {
    const { rows } = await pool.query(`
      INSERT INTO tenants (nombre_comercial, slug_url, direccion, telefono, estado_cuenta)
      VALUES ($1, $2, $3, $4, 'ACTIVO')
      RETURNING id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, created_at
    `, [data.nombre_comercial, data.slug_url, data.direccion || null, data.telefono || null]);
    return rows[0];
  }
}

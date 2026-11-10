import { pool } from '../config/db';

export class NegocioModel {
  static async getTenantInfo(tenantId: string) {
    const { rows } = await pool.query(`
      SELECT id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, descripcion, logo_url, banner_url, created_at, updated_at
      FROM tenants
      WHERE id = $1
    `, [tenantId]);
    return rows[0] || null;
  }

  static async updateTenantInfo(tenantId: string, data: Partial<{
    nombre_comercial: string;
    slug_url: string;
    direccion: string;
    telefono: string;
    descripcion: string | null;
    logo_url: string;
    banner_url: string;
  }>) {
    const hasDesc = data.descripcion !== undefined;
    const cleanDesc =
      hasDesc && data.descripcion && data.descripcion.trim() !== ''
        ? data.descripcion.trim()
        : null;

    const values = [
      data.nombre_comercial !== undefined ? data.nombre_comercial : null,
      data.slug_url !== undefined ? data.slug_url : null,
      data.direccion !== undefined ? data.direccion : null,
      data.telefono !== undefined ? data.telefono : null,
      hasDesc,
      cleanDesc,
      data.logo_url !== undefined ? data.logo_url : null,
      data.banner_url !== undefined ? data.banner_url : null,
      tenantId,
    ];

    const { rows } = await pool.query(
      `
      UPDATE tenants
      SET nombre_comercial = COALESCE($1, nombre_comercial),
          slug_url = COALESCE($2, slug_url),
          direccion = COALESCE($3, direccion),
          telefono = COALESCE($4, telefono),
          descripcion = CASE WHEN $5::boolean THEN $6 ELSE descripcion END,
          logo_url = COALESCE($7, logo_url),
          banner_url = COALESCE($8, banner_url),
          updated_at = clock_timestamp()
      WHERE id = $9
      RETURNING id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, descripcion, logo_url, banner_url, created_at, updated_at
    `,
      values
    );

    return rows[0];
  }

  static async getHorarios(tenantId: string, barberoId?: string) {
    const { rows } = await pool.query(`
      SELECT 
        h.id, h.tenant_id, h.usuario_id, h.dia_semana, 
        h.hora_inicio::text, h.hora_fin::text,
        u.nombre_completo AS barbero_nombre
      FROM horarios_barbero h
      LEFT JOIN usuarios u ON h.usuario_id = u.id
      WHERE h.tenant_id = $1
        AND ($2::uuid IS NULL OR h.usuario_id = $2::uuid)
        AND UPPER(COALESCE(u.rol::text, '')) <> 'SUPERADMIN'
      ORDER BY h.dia_semana ASC, h.hora_inicio ASC
    `, [tenantId, barberoId || null]);
    return rows;
  }

  static async saveHorario(tenantId: string, data: {
    usuario_id: string;
    dia_semana: number;
    hora_inicio: string;
    hora_fin: string;
    pausa_inicio?: string | null;
    pausa_fin?: string | null;
  }) {
    // Validar usuario y sincronizar tenant si es necesario
    const { rows: uRows } = await pool.query(
      "SELECT id, tenant_id FROM usuarios WHERE id = $1",
      [data.usuario_id]
    );
    if (!uRows[0]) {
      throw new Error('El barbero seleccionado no existe en el sistema');
    }

    let targetTenantId = uRows[0].tenant_id;
    if (!targetTenantId) {
      await pool.query("UPDATE usuarios SET tenant_id = $1 WHERE id = $2", [tenantId, data.usuario_id]);
      targetTenantId = tenantId;
    }

    const { rows } = await pool.query(`
      INSERT INTO horarios_barbero (tenant_id, usuario_id, dia_semana, hora_inicio, hora_fin, pausa_inicio, pausa_fin)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, tenant_id, usuario_id, dia_semana, hora_inicio::text, hora_fin::text, pausa_inicio::text, pausa_fin::text
    `, [targetTenantId, data.usuario_id, data.dia_semana, data.hora_inicio, data.hora_fin, data.pausa_inicio || null, data.pausa_fin || null]);
    return rows[0];
  }

  static async deleteHorario(tenantId: string, horarioId: string): Promise<boolean> {
    const { rowCount } = await pool.query(
      'DELETE FROM horarios_barbero WHERE id = $1 AND tenant_id = $2',
      [horarioId, tenantId]
    );
    return (rowCount ?? 0) > 0;
  }

  static async getBarberos(tenantId: string, barberoId?: string) {
    const { rows } = await pool.query(`
      SELECT id, nombre_completo, correo, rol, foto_url, estado,
             COALESCE(google_calendar_connected, false) AS google_calendar_connected
      FROM usuarios
      WHERE tenant_id = $1
        AND (rol = 'BARBER' OR rol = 'OWNER')
        AND UPPER(COALESCE(rol::text, '')) <> 'SUPERADMIN'
        AND estado = 'ACTIVO'
        AND ($2::uuid IS NULL OR id = $2::uuid)
      ORDER BY nombre_completo ASC
    `, [tenantId, barberoId || null]);
    return rows;
  }
}

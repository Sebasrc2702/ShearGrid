import { pool } from '../config/db';

export class NegocioModel {
  static async getTenantInfo(tenantId: string) {
    const { rows } = await pool.query(`
      SELECT id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, logo_url, banner_url, created_at, updated_at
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
    logo_url: string;
    banner_url: string;
  }>) {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (data.nombre_comercial !== undefined) {
      fields.push(`nombre_comercial = $${idx++}`);
      values.push(data.nombre_comercial);
    }
    if (data.slug_url !== undefined) {
      fields.push(`slug_url = $${idx++}`);
      values.push(data.slug_url);
    }
    if (data.direccion !== undefined) {
      fields.push(`direccion = $${idx++}`);
      values.push(data.direccion);
    }
    if (data.telefono !== undefined) {
      fields.push(`telefono = $${idx++}`);
      values.push(data.telefono);
    }
    if (data.logo_url !== undefined) {
      fields.push(`logo_url = $${idx++}`);
      values.push(data.logo_url);
    }
    if (data.banner_url !== undefined) {
      fields.push(`banner_url = $${idx++}`);
      values.push(data.banner_url);
    }

    if (fields.length === 0) {
      return this.getTenantInfo(tenantId);
    }

    fields.push(`updated_at = clock_timestamp()`);
    values.push(tenantId);

    const { rows } = await pool.query(`
      UPDATE tenants
      SET ${fields.join(', ')}
      WHERE id = $${idx}
      RETURNING id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, logo_url, banner_url, created_at, updated_at
    `, values);

    return rows[0];
  }

  static async getHorarios(tenantId: string) {
    const { rows } = await pool.query(`
      SELECT 
        h.id, h.tenant_id, h.usuario_id, h.dia_semana, 
        h.hora_inicio::text, h.hora_fin::text,
        u.nombre_completo AS barbero_nombre
      FROM horarios_barbero h
      LEFT JOIN usuarios u ON h.usuario_id = u.id
      WHERE h.tenant_id = $1
      ORDER BY h.dia_semana ASC, h.hora_inicio ASC
    `, [tenantId]);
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

  static async getBarberos(tenantId: string) {
    const { rows } = await pool.query(`
      SELECT id, nombre_completo, correo, rol, foto_url, estado
      FROM usuarios
      WHERE tenant_id = $1 AND (rol = 'BARBER' OR rol = 'OWNER') AND estado = 'ACTIVO'
      ORDER BY nombre_completo ASC
    `, [tenantId]);
    return rows;
  }
}

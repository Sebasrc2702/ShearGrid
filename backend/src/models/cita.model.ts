import { pool } from '../config/db';

export interface CitaDTO {
  id: string;
  tenant_id: string;
  barbero_id: string;
  barbero_nombre?: string;
  servicio_id?: string | null;
  servicio_nombre?: string;
  precio_servicio?: number;
  duracion_minutos?: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  estado: string;
  tipo_evento?: 'CITA_CLIENTE' | 'BLOQUEO_MANUAL';
  google_event_id?: string | null;
  token_cancelacion?: string;
  token_confirmacion?: string;
  cliente_nombre?: string | null;
  cliente_telefono?: string | null;
  cliente_correo?: string | null;
  notas?: string | null;
  created_at: string;
  updated_at: string;
}

export class CitaModel {
  static async findByTenant(
    tenantId?: string | null,
    filtros?: { fecha?: string; barbero_id?: string; estado?: string }
  ): Promise<CitaDTO[]> {
    const conditions: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (tenantId) {
      conditions.push(`c.tenant_id = $${idx++}`);
      values.push(tenantId);
    }

    if (filtros?.fecha) {
      conditions.push(`c.fecha = $${idx++}`);
      values.push(filtros.fecha);
    }

    if (filtros?.barbero_id) {
      conditions.push(`c.barbero_id = $${idx++}`);
      values.push(filtros.barbero_id);
    }

    if (filtros?.estado) {
      conditions.push(`LOWER(c.estado) = LOWER($${idx++})`);
      values.push(filtros.estado);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        c.id,
        c.tenant_id,
        c.barbero_id,
        u.nombre_completo AS barbero_nombre,
        c.servicio_id,
        s.nombre AS servicio_nombre,
        s.precio_referencial::numeric AS precio_servicio,
        s.duracion_minutos,
        c.fecha::text AS fecha,
        c.hora_inicio::text AS hora_inicio,
        c.hora_fin::text AS hora_fin,
        c.estado,
        COALESCE(c.tipo_evento, 'CITA_CLIENTE') AS tipo_evento,
        c.google_event_id,
        c.token_cancelacion,
        c.token_confirmacion,
        c.cliente_nombre,
        c.cliente_telefono,
        c.cliente_correo,
        c.notas,
        c.created_at,
        c.updated_at
      FROM citas c
      LEFT JOIN usuarios u ON c.barbero_id = u.id
      LEFT JOIN servicios s ON c.servicio_id = s.id
      ${whereClause}
      ORDER BY c.fecha DESC, c.hora_inicio ASC
    `;

    const { rows } = await pool.query(query, values);
    return rows;
  }

  static async findById(id: string, tenantId?: string | null): Promise<CitaDTO | null> {
    const query = `
      SELECT 
        c.id, c.tenant_id, c.barbero_id, u.nombre_completo AS barbero_nombre,
        c.servicio_id, s.nombre AS servicio_nombre, s.precio_referencial::numeric AS precio_servicio,
        c.fecha::text AS fecha, c.hora_inicio::text AS hora_inicio, c.hora_fin::text AS hora_fin,
        c.estado, COALESCE(c.tipo_evento, 'CITA_CLIENTE') AS tipo_evento,
        c.google_event_id, c.token_cancelacion, c.token_confirmacion,
        c.cliente_nombre, c.cliente_telefono, c.cliente_correo, c.notas,
        c.created_at, c.updated_at
      FROM citas c
      LEFT JOIN usuarios u ON c.barbero_id = u.id
      LEFT JOIN servicios s ON c.servicio_id = s.id
      WHERE c.id = $1 ${tenantId ? 'AND c.tenant_id = $2' : ''}
    `;
    const params = tenantId ? [id, tenantId] : [id];
    const { rows } = await pool.query(query, params);
    return rows[0] || null;
  }

  static async create(data: {
    tenant_id: string;
    barbero_id: string;
    servicio_id?: string;
    fecha: string;
    hora_inicio: string;
    hora_fin: string;
    cliente_nombre?: string;
    cliente_telefono?: string;
    cliente_correo?: string;
    notas?: string;
    estado?: string;
    tipo_evento?: 'CITA_CLIENTE' | 'BLOQUEO_MANUAL';
  }): Promise<CitaDTO> {
    const { rows } = await pool.query(`
      INSERT INTO citas (
        tenant_id, barbero_id, servicio_id, fecha, hora_inicio, hora_fin,
        cliente_nombre, cliente_telefono, cliente_correo, notas, estado, tipo_evento
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11, 'CONFIRMADA'), COALESCE($12, 'CITA_CLIENTE'))
      RETURNING id, tenant_id, barbero_id, servicio_id, fecha::text, hora_inicio::text,
                hora_fin::text, estado, tipo_evento, cliente_nombre, cliente_telefono, cliente_correo,
                google_event_id, token_cancelacion, token_confirmacion, notas, created_at, updated_at
    `, [
      data.tenant_id,
      data.barbero_id,
      data.servicio_id || null,
      data.fecha,
      data.hora_inicio,
      data.hora_fin,
      data.cliente_nombre || null,
      data.cliente_telefono || null,
      data.cliente_correo || null,
      data.notas || null,
      data.estado || 'CONFIRMADA',
      data.tipo_evento || 'CITA_CLIENTE'
    ]);

    return this.findById(rows[0].id, data.tenant_id) as Promise<CitaDTO>;
  }

  static async updateEstado(id: string, estado: string, tenantId?: string | null): Promise<CitaDTO | null> {
    const query = tenantId
      ? `UPDATE citas SET estado = $1, updated_at = clock_timestamp() WHERE id = $2 AND tenant_id = $3 RETURNING id`
      : `UPDATE citas SET estado = $1, updated_at = clock_timestamp() WHERE id = $2 RETURNING id`;
    const params = tenantId ? [estado, id, tenantId] : [estado, id];
    const { rows } = await pool.query(query, params);
    if (!rows[0]) return null;
    return this.findById(id, tenantId);
  }

  static async delete(id: string, tenantId?: string | null): Promise<boolean> {
    const query = tenantId
      ? 'DELETE FROM citas WHERE id = $1 AND tenant_id = $2'
      : 'DELETE FROM citas WHERE id = $1';
    const params = tenantId ? [id, tenantId] : [id];
    const { rowCount } = await pool.query(query, params);
    return (rowCount ?? 0) > 0;
  }
}

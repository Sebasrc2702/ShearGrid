import { pool } from '../config/db';

export interface ServicioDTO {
  id: string;
  tenant_id: string;
  nombre: string;
  categoria?: string;
  duracion_minutos: number;
  precio_referencial: number;
  descripcion?: string | null;
  icono_estilo?: string;
  popular: boolean;
  created_at: string;
  updated_at: string;
}

export class ServicioModel {
  static async findByTenant(tenantId?: string | null): Promise<ServicioDTO[]> {
    if (!tenantId) {
      // Superadmin o global
      const { rows } = await pool.query(`
        SELECT id, tenant_id, nombre, categoria, duracion_minutos, precio_referencial::numeric, 
               descripcion, icono_estilo, popular, created_at, updated_at
        FROM servicios
        ORDER BY categoria ASC, nombre ASC
      `);
      return rows;
    }

    const { rows } = await pool.query(`
      SELECT id, tenant_id, nombre, categoria, duracion_minutos, precio_referencial::numeric, 
             descripcion, icono_estilo, popular, created_at, updated_at
      FROM servicios
      WHERE tenant_id = $1
      ORDER BY categoria ASC, nombre ASC
    `, [tenantId]);
    return rows;
  }

  static async findById(id: string, tenantId?: string | null): Promise<ServicioDTO | null> {
    const query = tenantId
      ? 'SELECT * FROM servicios WHERE id = $1 AND tenant_id = $2'
      : 'SELECT * FROM servicios WHERE id = $1';
    const params = tenantId ? [id, tenantId] : [id];
    const { rows } = await pool.query(query, params);
    return rows[0] || null;
  }

  static async create(data: {
    tenant_id: string;
    nombre: string;
    categoria?: string;
    duracion_minutos: number;
    precio_referencial: number;
    descripcion?: string;
    icono_estilo?: string;
    popular?: boolean;
  }): Promise<ServicioDTO> {
    const { rows } = await pool.query(`
      INSERT INTO servicios (
        tenant_id, nombre, categoria, duracion_minutos, precio_referencial, descripcion, icono_estilo, popular
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, tenant_id, nombre, categoria, duracion_minutos, precio_referencial::numeric,
                descripcion, icono_estilo, popular, created_at, updated_at
    `, [
      data.tenant_id,
      data.nombre,
      data.categoria || 'Cortes',
      data.duracion_minutos,
      data.precio_referencial,
      data.descripcion || null,
      data.icono_estilo || 'CORTE',
      data.popular ?? false
    ]);
    return rows[0];
  }

  static async update(
    id: string,
    data: Partial<{
      nombre: string;
      categoria: string;
      duracion_minutos: number;
      precio_referencial: number;
      descripcion: string;
      icono_estilo: string;
      popular: boolean;
    }>,
    tenantId?: string | null
  ): Promise<ServicioDTO | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (data.nombre !== undefined) {
      fields.push(`nombre = $${idx++}`);
      values.push(data.nombre);
    }
    if (data.categoria !== undefined) {
      fields.push(`categoria = $${idx++}`);
      values.push(data.categoria);
    }
    if (data.duracion_minutos !== undefined) {
      fields.push(`duracion_minutos = $${idx++}`);
      values.push(data.duracion_minutos);
    }
    if (data.precio_referencial !== undefined) {
      fields.push(`precio_referencial = $${idx++}`);
      values.push(data.precio_referencial);
    }
    if (data.descripcion !== undefined) {
      fields.push(`descripcion = $${idx++}`);
      values.push(data.descripcion);
    }
    if (data.icono_estilo !== undefined) {
      fields.push(`icono_estilo = $${idx++}`);
      values.push(data.icono_estilo);
    }
    if (data.popular !== undefined) {
      fields.push(`popular = $${idx++}`);
      values.push(data.popular);
    }

    if (fields.length === 0) {
      return this.findById(id, tenantId);
    }

    fields.push(`updated_at = clock_timestamp()`);
    values.push(id);
    const idIdx = idx++;

    let whereClause = `WHERE id = $${idIdx}`;
    if (tenantId) {
      values.push(tenantId);
      whereClause += ` AND tenant_id = $${idx++}`;
    }

    const { rows } = await pool.query(`
      UPDATE servicios
      SET ${fields.join(', ')}
      ${whereClause}
      RETURNING id, tenant_id, nombre, categoria, duracion_minutos, precio_referencial::numeric,
                descripcion, icono_estilo, popular, created_at, updated_at
    `, values);

    return rows[0] || null;
  }

  static async delete(id: string, tenantId?: string | null): Promise<boolean> {
    const query = tenantId
      ? 'DELETE FROM servicios WHERE id = $1 AND tenant_id = $2'
      : 'DELETE FROM servicios WHERE id = $1';
    const params = tenantId ? [id, tenantId] : [id];
    const { rowCount } = await pool.query(query, params);
    return (rowCount ?? 0) > 0;
  }
}

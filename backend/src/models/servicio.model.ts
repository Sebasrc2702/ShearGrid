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
  imagen_url?: string | null;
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
               descripcion, icono_estilo, imagen_url, popular, created_at, updated_at
        FROM servicios
        ORDER BY categoria ASC, nombre ASC
      `);
      return rows;
    }

    const { rows } = await pool.query(`
      SELECT id, tenant_id, nombre, categoria, duracion_minutos, precio_referencial::numeric, 
             descripcion, icono_estilo, imagen_url, popular, created_at, updated_at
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
    imagen_url?: string | null;
    popular?: boolean;
  }): Promise<ServicioDTO> {
    const { rows } = await pool.query(`
      INSERT INTO servicios (
        tenant_id, nombre, categoria, duracion_minutos, precio_referencial, descripcion, icono_estilo, imagen_url, popular
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id, tenant_id, nombre, categoria, duracion_minutos, precio_referencial::numeric,
                descripcion, icono_estilo, imagen_url, popular, created_at, updated_at
    `, [
      data.tenant_id,
      data.nombre,
      data.categoria || 'Cortes',
      data.duracion_minutos,
      data.precio_referencial,
      data.descripcion || null,
      data.icono_estilo || 'CORTE',
      data.imagen_url || null,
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
      imagen_url: string | null;
      popular: boolean;
    }>,
    tenantId?: string | null
  ): Promise<ServicioDTO | null> {
    const hasDesc = data.descripcion !== undefined;
    const hasImg = data.imagen_url !== undefined;

    const values = [
      data.nombre !== undefined ? data.nombre : null,
      data.categoria !== undefined ? data.categoria : null,
      data.duracion_minutos !== undefined ? Number(data.duracion_minutos) : null,
      data.precio_referencial !== undefined ? Number(data.precio_referencial) : null,
      hasDesc,
      hasDesc ? data.descripcion || null : null,
      data.icono_estilo !== undefined ? data.icono_estilo : null,
      hasImg,
      hasImg ? data.imagen_url || null : null,
      data.popular !== undefined ? Boolean(data.popular) : null,
      id,
      tenantId || null,
    ];

    const { rows } = await pool.query(
      `
      UPDATE servicios
      SET nombre = COALESCE($1, nombre),
          categoria = COALESCE($2, categoria),
          duracion_minutos = COALESCE($3, duracion_minutos),
          precio_referencial = COALESCE($4, precio_referencial),
          descripcion = CASE WHEN $5::boolean THEN $6 ELSE descripcion END,
          icono_estilo = COALESCE($7, icono_estilo),
          imagen_url = CASE WHEN $8::boolean THEN $9 ELSE imagen_url END,
          popular = COALESCE($10, popular),
          updated_at = clock_timestamp()
      WHERE id = $11
        AND ($12::uuid IS NULL OR tenant_id = $12::uuid)
      RETURNING id, tenant_id, nombre, categoria, duracion_minutos, precio_referencial::numeric,
                descripcion, icono_estilo, imagen_url, popular, created_at, updated_at
    `,
      values
    );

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

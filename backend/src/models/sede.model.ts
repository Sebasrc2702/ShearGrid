import { pool } from '../config/db';

export interface Sede {
  id: string;
  tenant_id: string;
  nombre: string;
  descripcion?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  ciudad?: string | null;
  imagen_url?: string | null;
  es_principal: boolean;
  estado: 'ACTIVO' | 'INACTIVO';
  total_personal?: number;
  created_at?: string;
  updated_at?: string;
}

export class SedeModel {
  private static schemaReady = false;

  /**
   * Garantiza de forma auto-reparable que la tabla public.sedes, las columnas
   * es_franquicia y max_sedes en tenants, y sede_id en citas y transacciones_caja existan en PostgreSQL.
   */
  static async ensureSchemaReady(): Promise<void> {
    if (this.schemaReady) return;
    try {
      await pool.query(`
        ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS es_franquicia BOOLEAN DEFAULT FALSE NOT NULL;
        ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS max_sedes INTEGER DEFAULT 1 NOT NULL;

        CREATE TABLE IF NOT EXISTS public.sedes (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
          nombre VARCHAR(150) NOT NULL,
          descripcion TEXT,
          direccion TEXT,
          telefono VARCHAR(30),
          ciudad VARCHAR(100),
          imagen_url TEXT,
          es_principal BOOLEAN DEFAULT FALSE NOT NULL,
          estado VARCHAR(20) DEFAULT 'ACTIVO' NOT NULL,
          created_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT clock_timestamp() NOT NULL
        );

        -- Garantizar compatibilidad con esquemas previos de sedes
        ALTER TABLE public.sedes ADD COLUMN IF NOT EXISTS descripcion TEXT;
        ALTER TABLE public.sedes ADD COLUMN IF NOT EXISTS direccion TEXT;
        ALTER TABLE public.sedes ADD COLUMN IF NOT EXISTS telefono VARCHAR(30);
        ALTER TABLE public.sedes ADD COLUMN IF NOT EXISTS ciudad VARCHAR(100);
        ALTER TABLE public.sedes ADD COLUMN IF NOT EXISTS imagen_url TEXT;
        ALTER TABLE public.sedes ADD COLUMN IF NOT EXISTS es_principal BOOLEAN DEFAULT FALSE;
        ALTER TABLE public.sedes ADD COLUMN IF NOT EXISTS estado VARCHAR(20) DEFAULT 'ACTIVO';
        ALTER TABLE public.sedes ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT clock_timestamp();
        ALTER TABLE public.sedes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT clock_timestamp();

        ALTER TABLE public.sedes ENABLE ROW LEVEL SECURITY;

        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sedes' AND policyname = 'sedes_tenant_isolation'
          ) THEN
            CREATE POLICY sedes_tenant_isolation ON public.sedes
              FOR ALL
              USING (tenant_id = (SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid))
              WITH CHECK (tenant_id = (SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid));
          END IF;
        END $$;

        ALTER TABLE public.citas ADD COLUMN IF NOT EXISTS sede_id UUID REFERENCES public.sedes(id) ON DELETE SET NULL;
        ALTER TABLE public.transacciones_caja ADD COLUMN IF NOT EXISTS sede_id UUID REFERENCES public.sedes(id) ON DELETE SET NULL;
        ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS sede_id UUID REFERENCES public.sedes(id) ON DELETE SET NULL;
      `);
      this.schemaReady = true;
    } catch (err: any) {
      console.warn('⚠️ [SedeModel.ensureSchemaReady] Aviso al comprobar esquema de sedes:', err?.message || err);
    }
  }

  /**
   * Garantiza que el negocio tenga al menos una sede principal ("Sede Principal"),
   * utilizando los datos de contacto y dirección del tenant si aún no ha creado sucursales.
   */
  static async ensureDefaultSede(tenantId: string): Promise<Sede | null> {
    await this.ensureSchemaReady();
    try {
      const { rows: existing } = await pool.query(
        `SELECT id, tenant_id, nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado, created_at, updated_at
         FROM public.sedes
         WHERE tenant_id = $1::uuid
         ORDER BY es_principal DESC, created_at ASC
         LIMIT 1`,
        [tenantId]
      );

      if (existing.length > 0) {
        return existing[0];
      }

      // Si no existe ninguna sede, consultar datos del tenant para auto-aprovisionar la principal
      const { rows: tenantRows } = await pool.query(
        `SELECT nombre_comercial, descripcion, direccion, telefono FROM public.tenants WHERE id = $1::uuid LIMIT 1`,
        [tenantId]
      );
      if (tenantRows.length === 0) return null;

      const t = tenantRows[0];
      const { rows: nuevaSede } = await pool.query(
        `INSERT INTO public.sedes (tenant_id, nombre, descripcion, direccion, telefono, es_principal, estado)
         VALUES ($1::uuid, 'Sede Principal', $2, $3, $4, true, 'ACTIVO')
         RETURNING id, tenant_id, nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado, created_at, updated_at`,
        [tenantId, t.descripcion || null, t.direccion || null, t.telefono || null]
      );

      return nuevaSede[0] || null;
    } catch (err: any) {
      console.warn('⚠️ [SedeModel.ensureDefaultSede] Aviso:', err?.message || err);
      return null;
    }
  }

  /**
   * Obtiene todas las sedes de un tenant (para administración).
   */
  static async findByTenant(tenantId: string): Promise<Sede[]> {
    await this.ensureSchemaReady();
    await this.ensureDefaultSede(tenantId);

    const { rows } = await pool.query(
      `SELECT 
        s.id, s.tenant_id, s.nombre, s.descripcion, s.direccion, s.telefono, s.ciudad, s.imagen_url, s.es_principal, s.estado, s.created_at, s.updated_at,
        COUNT(u.id)::int AS total_personal
       FROM public.sedes s
       LEFT JOIN public.usuarios u ON u.sede_id = s.id AND LOWER(u.estado) = 'activo'
       WHERE s.tenant_id = $1::uuid
       GROUP BY s.id
       ORDER BY s.es_principal DESC, s.nombre ASC`,
      [tenantId]
    );

    return rows;
  }

  /**
   * Obtiene las sedes activas para el flujo de agendamiento público.
   */
  static async findActiveByTenant(tenantId: string): Promise<Sede[]> {
    await this.ensureSchemaReady();
    await this.ensureDefaultSede(tenantId);

    const { rows } = await pool.query(
      `SELECT id, tenant_id, nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado, created_at, updated_at
       FROM public.sedes
       WHERE tenant_id = $1::uuid AND UPPER(estado) = 'ACTIVO'
       ORDER BY es_principal DESC, nombre ASC`,
      [tenantId]
    );

    return rows;
  }

  /**
   * Busca una sede por ID.
   */
  static async findById(id: string, tenantId?: string | null): Promise<Sede | null> {
    await this.ensureSchemaReady();
    const query = tenantId
      ? `SELECT id, tenant_id, nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado, created_at, updated_at
         FROM public.sedes
         WHERE id = $1::uuid AND tenant_id = $2::uuid LIMIT 1`
      : `SELECT id, tenant_id, nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado, created_at, updated_at
         FROM public.sedes
         WHERE id = $1::uuid LIMIT 1`;
    const params = tenantId ? [id, tenantId] : [id];
    const { rows } = await pool.query(query, params);
    return rows[0] || null;
  }

  /**
   * Crea una nueva sede/sucursal para el negocio verificando el límite de max_sedes.
   */
  static async create(
    tenantId: string,
    data: {
      nombre: string;
      descripcion?: string | null;
      direccion?: string | null;
      telefono?: string | null;
      ciudad?: string | null;
      imagen_url?: string | null;
      es_principal?: boolean;
      estado?: 'ACTIVO' | 'INACTIVO';
    },
    isSuperAdmin = false
  ): Promise<Sede> {
    await this.ensureSchemaReady();

    // Validar límite de max_sedes si no es SuperAdmin
    if (!isSuperAdmin) {
      const { rows: tRows } = await pool.query(
        `SELECT es_franquicia, COALESCE(max_sedes, 1)::int AS max_sedes FROM public.tenants WHERE id = $1::uuid LIMIT 1`,
        [tenantId]
      );
      const maxSedes = tRows[0]?.max_sedes ?? 1;

      const { rows: countRows } = await pool.query(
        `SELECT COUNT(*)::int AS total FROM public.sedes WHERE tenant_id = $1::uuid AND UPPER(estado) = 'ACTIVO'`,
        [tenantId]
      );
      const totalActivas = countRows[0]?.total ?? 0;

      if (totalActivas >= maxSedes) {
        throw new Error(
          `Has alcanzado el límite de ${maxSedes} sede(s) permitidas para este negocio. Comunícate con soporte o actualiza a plan Franquicia para agregar más sucursales.`
        );
      }
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const esPrincipal = Boolean(data.es_principal);
      if (esPrincipal) {
        // Solo puede haber una sede principal por negocio
        await client.query(
          `UPDATE public.sedes SET es_principal = false, updated_at = clock_timestamp() WHERE tenant_id = $1::uuid`,
          [tenantId]
        );
      }

      const { rows } = await client.query(
        `INSERT INTO public.sedes (
          tenant_id, nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado
        )
        VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, tenant_id, nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado, created_at, updated_at`,
        [
          tenantId,
          data.nombre.trim(),
          data.descripcion?.trim() || null,
          data.direccion?.trim() || null,
          data.telefono?.trim() || null,
          data.ciudad?.trim() || null,
          data.imagen_url?.trim() || null,
          esPrincipal,
          data.estado || 'ACTIVO',
        ]
      );

      await client.query('COMMIT');
      return rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Actualiza los datos de una sede/sucursal existente.
   */
  static async update(
    id: string,
    tenantId: string,
    data: {
      nombre?: string;
      descripcion?: string | null;
      direccion?: string | null;
      telefono?: string | null;
      ciudad?: string | null;
      imagen_url?: string | null;
      es_principal?: boolean;
      estado?: 'ACTIVO' | 'INACTIVO';
    }
  ): Promise<Sede | null> {
    await this.ensureSchemaReady();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      if (data.es_principal) {
        await client.query(
          `UPDATE public.sedes SET es_principal = false, updated_at = clock_timestamp() WHERE tenant_id = $1::uuid`,
          [tenantId]
        );
      }

      const { rows } = await client.query(
        `UPDATE public.sedes
         SET nombre = COALESCE($1, nombre),
             descripcion = CASE WHEN $2::boolean THEN $3 ELSE descripcion END,
             direccion = CASE WHEN $4::boolean THEN $5 ELSE direccion END,
             telefono = CASE WHEN $6::boolean THEN $7 ELSE telefono END,
             ciudad = CASE WHEN $8::boolean THEN $9 ELSE ciudad END,
             imagen_url = CASE WHEN $10::boolean THEN $11 ELSE imagen_url END,
             es_principal = COALESCE($12, es_principal),
             estado = COALESCE($13, estado),
             updated_at = clock_timestamp()
         WHERE id = $14::uuid AND tenant_id = $15::uuid
         RETURNING id, tenant_id, nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado, created_at, updated_at`,
        [
          data.nombre?.trim() || null,
          data.descripcion !== undefined,
          data.descripcion?.trim() || null,
          data.direccion !== undefined,
          data.direccion?.trim() || null,
          data.telefono !== undefined,
          data.telefono?.trim() || null,
          data.ciudad !== undefined,
          data.ciudad?.trim() || null,
          data.imagen_url !== undefined,
          data.imagen_url?.trim() || null,
          data.es_principal !== undefined ? Boolean(data.es_principal) : null,
          data.estado || null,
          id,
          tenantId,
        ]
      );

      await client.query('COMMIT');
      return rows[0] || null;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Asigna una lista de especialistas/usuarios a una sede específica dentro del tenant.
   */
  static async assignPersonal(sedeId: string, tenantId: string, usuarioIds: string[]): Promise<void> {
    await this.ensureSchemaReady();
    if (!usuarioIds || usuarioIds.length === 0) return;
    await pool.query(
      `UPDATE public.usuarios
       SET sede_id = $1::uuid
       WHERE id = ANY($2::uuid[]) AND tenant_id = $3::uuid`,
      [sedeId, usuarioIds, tenantId]
    );
  }

  /**
   * Reasigna o desasigna un usuario individual a una sede (o null si queda flotante/general).
   */
  static async setUsuarioSede(usuarioId: string, tenantId: string, sedeId: string | null): Promise<void> {
    await this.ensureSchemaReady();
    await pool.query(
      `UPDATE public.usuarios
       SET sede_id = $1
       WHERE id = $2::uuid AND tenant_id = $3::uuid`,
      [sedeId ? sedeId : null, usuarioId, tenantId]
    );
  }
}

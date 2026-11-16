import { Request, Response } from 'express';
import { pool } from '../config/db';

async function resolveTenantId(req: Request): Promise<string | null> {
  if (req.user?.rol?.toUpperCase() !== 'SUPERADMIN') {
    return req.user?.tenantId || null;
  }

  let tenantId =
    req.tenantId ||
    (req.headers['x-tenant-id'] as string) ||
    (req.query.tenant_id as string) ||
    null;

  if (!tenantId) {
    const { rows } = await pool.query('SELECT id FROM tenants ORDER BY created_at ASC LIMIT 1');
    if (rows[0]) {
      tenantId = rows[0].id;
    }
  }
  return tenantId;
}

export class CategoriaServicioController {
  /**
   * GET /api/v1/categorias-servicio
   * Lista las categorías de servicios del tenant actual.
   * Si ?solo_activas=true, retorna únicamente aquellas con activo = TRUE.
   */
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({
          success: false,
          message: 'No se encontró una barbería asociada para consultar las categorías.',
        });
        return;
      }

      const soloActivas = req.query.solo_activas === 'true';

      // Si el tenant aún no tiene ninguna categoría en categorias_servicio, sembrar las iniciales
      const { rows: countRows } = await pool.query(
        'SELECT COUNT(*)::int AS total FROM public.categorias_servicio WHERE tenant_id = $1',
        [tenantId]
      );
      if ((countRows[0]?.total || 0) === 0) {
        await pool.query(
          `INSERT INTO public.categorias_servicio (tenant_id, nombre, activo)
           VALUES ($1, 'Cortes', TRUE), ($1, 'Barba', TRUE), ($1, 'Combos', TRUE), ($1, 'Tratamientos', TRUE)
           ON CONFLICT (tenant_id, nombre) DO NOTHING`,
          [tenantId]
        );
      }

      const query = soloActivas
        ? `SELECT id, tenant_id, nombre, activo, created_at
           FROM public.categorias_servicio
           WHERE tenant_id = $1 AND activo = TRUE
           ORDER BY nombre ASC`
        : `SELECT id, tenant_id, nombre, activo, created_at
           FROM public.categorias_servicio
           WHERE tenant_id = $1
           ORDER BY activo DESC, nombre ASC`;

      const { rows } = await pool.query(query, [tenantId]);
      res.status(200).json({
        success: true,
        data: rows,
      });
    } catch (error) {
      console.error('❌ [CategoriaServicioController.getAll] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al consultar las categorías de servicios',
      });
    }
  }

  /**
   * POST /api/v1/categorias-servicio
   * Crea una nueva categoría de servicio asociada al tenant_id
   */
  static async create(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({
          success: false,
          message: 'Se requiere una barbería (tenant) para crear categorías de servicios.',
        });
        return;
      }

      const nombre = String(req.body.nombre || '').trim();
      if (!nombre) {
        res.status(400).json({
          success: false,
          message: 'El nombre de la categoría es obligatorio.',
        });
        return;
      }

      if (nombre.length > 60) {
        res.status(400).json({
          success: false,
          message: 'El nombre de la categoría no puede superar los 60 caracteres.',
        });
        return;
      }

      // Verificar si ya existe (case-insensitive) para este tenant
      const { rows: existing } = await pool.query(
        `SELECT id, tenant_id, nombre, activo, created_at
         FROM public.categorias_servicio
         WHERE tenant_id = $1 AND LOWER(nombre) = LOWER($2)
         LIMIT 1`,
        [tenantId, nombre]
      );

      if (existing.length > 0) {
        res.status(409).json({
          success: false,
          message: `La categoría "${existing[0].nombre}" ya existe en tu barbería.`,
        });
        return;
      }

      const { rows } = await pool.query(
        `INSERT INTO public.categorias_servicio (tenant_id, nombre, activo)
         VALUES ($1, $2, TRUE)
         RETURNING id, tenant_id, nombre, activo, created_at`,
        [tenantId, nombre]
      );

      res.status(201).json({
        success: true,
        message: 'Categoría de servicio creada exitosamente.',
        data: rows[0],
      });
    } catch (error) {
      console.error('❌ [CategoriaServicioController.create] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al registrar la categoría de servicio',
      });
    }
  }

  /**
   * PATCH /api/v1/categorias-servicio/:id/estado
   * Activa o desactiva una categoría de servicio del tenant
   */
  static async toggleActivo(req: Request, res: Response): Promise<void> {
    try {
      const esSuperAdmin = (req.user?.rol || '').toUpperCase() === 'SUPERADMIN';
      const tenantId = await resolveTenantId(req);
      const id = parseInt(req.params.id, 10);
      const { activo } = req.body;

      if (!esSuperAdmin && !tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      if (!id || Number.isNaN(id)) {
        res.status(400).json({ success: false, message: 'ID de categoría inválido.' });
        return;
      }

      const query = tenantId
        ? `UPDATE public.categorias_servicio
           SET activo = COALESCE($1, NOT activo)
           WHERE id = $2 AND tenant_id = $3
           RETURNING id, tenant_id, nombre, activo, created_at`
        : `UPDATE public.categorias_servicio
           SET activo = COALESCE($1, NOT activo)
           WHERE id = $2
           RETURNING id, tenant_id, nombre, activo, created_at`;

      const params = tenantId
        ? [typeof activo === 'boolean' ? activo : null, id, tenantId]
        : [typeof activo === 'boolean' ? activo : null, id];

      const { rows } = await pool.query(query, params);
      if (rows.length === 0) {
        res.status(404).json({
          success: false,
          message: 'Categoría no encontrada o no pertenece a tu barbería.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: `Categoría "${rows[0].nombre}" ${rows[0].activo ? 'activada' : 'desactivada'} correctamente.`,
        data: rows[0],
      });
    } catch (error) {
      console.error('❌ [CategoriaServicioController.toggleActivo] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al cambiar el estado de la categoría',
      });
    }
  }
}


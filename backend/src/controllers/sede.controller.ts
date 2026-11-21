import { Request, Response } from 'express';
import { SedeModel } from '../models/sede.model';
import { pool } from '../config/db';
import { resolveUploadedFileUrl } from '../middlewares/upload.middleware';

export class SedeController {
  /**
   * GET /api/v1/negocio/sedes
   * Lista todas las sedes del negocio autenticado (o por tenant_id si es superadmin),
   * retornando además el cupo utilizado (total_sedes) y permitido (max_sedes).
   */
  static async getSedes(req: Request, res: Response): Promise<void> {
    try {
      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';
      const tenantId = (esSuperAdmin && req.query.tenant_id)
        ? String(req.query.tenant_id)
        : req.user?.tenantId || req.tenantId;

      if (!tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const sedes = await SedeModel.findByTenant(tenantId);
      const { rows: tRows } = await pool.query(
        `SELECT es_franquicia, COALESCE(max_sedes, 1)::int AS max_sedes FROM public.tenants WHERE id = $1::uuid LIMIT 1`,
        [tenantId]
      );
      const maxSedes = tRows[0]?.max_sedes ?? 1;
      const esFranquicia = Boolean(tRows[0]?.es_franquicia);
      const totalSedes = sedes.filter((s) => (s.estado || '').toUpperCase() === 'ACTIVO').length;

      res.status(200).json({
        success: true,
        data: sedes,
        total_sedes: totalSedes,
        max_sedes: maxSedes,
        es_franquicia: esFranquicia,
        meta: {
          total_sedes: totalSedes,
          total_registradas: sedes.length,
          max_sedes: maxSedes,
          es_franquicia: esFranquicia,
        },
      });
    } catch (error: any) {
      console.error('❌ [SedeController.getSedes] Error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Error al consultar las sedes del negocio',
      });
    }
  }

  /**
   * POST /api/v1/negocio/sedes
   * Crea una nueva sede/sucursal para el negocio.
   */
  static async createSede(req: Request, res: Response): Promise<void> {
    try {
      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';
      const tenantId = (esSuperAdmin && req.body.tenant_id)
        ? String(req.body.tenant_id)
        : req.user?.tenantId || req.tenantId;

      if (!tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const { nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado } = req.body;
      if (!nombre || !String(nombre).trim()) {
        res.status(400).json({
          success: false,
          message: 'El nombre de la sede es obligatorio.',
        });
        return;
      }

      let fotoUrl = imagen_url ? String(imagen_url).trim() : null;
      if (req.file) {
        fotoUrl = await resolveUploadedFileUrl(req, 'sedes', req.file);
      }

      const nuevaSede = await SedeModel.create(
        tenantId,
        {
          nombre: String(nombre).trim(),
          descripcion: descripcion !== undefined ? (descripcion ? String(descripcion).trim() : null) : null,
          direccion: direccion ? String(direccion).trim() : null,
          telefono: telefono ? String(telefono).trim() : null,
          ciudad: ciudad ? String(ciudad).trim() : null,
          imagen_url: fotoUrl,
          es_principal: Boolean(es_principal),
          estado: estado === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO',
        },
        esSuperAdmin
      );

      res.status(201).json({
        success: true,
        message: 'Sede creada exitosamente',
        data: nuevaSede,
      });
    } catch (error: any) {
      console.error('❌ [SedeController.createSede] Error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Error al registrar la sede',
      });
    }
  }

  /**
   * PUT /api/v1/negocio/sedes/:id
   * Actualiza una sede existente.
   */
  static async updateSede(req: Request, res: Response): Promise<void> {
    try {
      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';
      const { id } = req.params;
      const tenantId = (esSuperAdmin && req.body.tenant_id)
        ? String(req.body.tenant_id)
        : req.user?.tenantId || req.tenantId;

      if (!tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const { nombre, descripcion, direccion, telefono, ciudad, imagen_url, es_principal, estado } = req.body;

      let fotoUrl = imagen_url !== undefined ? (imagen_url ? String(imagen_url).trim() : null) : undefined;
      if (req.file) {
        fotoUrl = await resolveUploadedFileUrl(req, 'sedes', req.file);
      }

      const actualizada = await SedeModel.update(id, tenantId, {
        nombre: nombre ? String(nombre).trim() : undefined,
        descripcion: descripcion !== undefined ? (descripcion ? String(descripcion).trim() : null) : undefined,
        direccion: direccion !== undefined ? (direccion ? String(direccion).trim() : null) : undefined,
        telefono: telefono !== undefined ? (telefono ? String(telefono).trim() : null) : undefined,
        ciudad: ciudad !== undefined ? (ciudad ? String(ciudad).trim() : null) : undefined,
        imagen_url: fotoUrl,
        es_principal: es_principal !== undefined ? Boolean(es_principal) : undefined,
        estado: estado !== undefined ? (estado === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO') : undefined,
      });

      if (!actualizada) {
        res.status(404).json({
          success: false,
          message: 'Sede no encontrada o no pertenece a tu negocio.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Sede actualizada exitosamente',
        data: actualizada,
      });
    } catch (error: any) {
      console.error('❌ [SedeController.updateSede] Error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Error al actualizar la sede',
      });
    }
  }

  /**
   * POST /api/v1/negocio/sedes/:id/imagen
   * Sube o actualiza la foto de portada de una sede hacia Supabase Storage.
   */
  static async uploadImagen(req: Request, res: Response): Promise<void> {
    try {
      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';
      const { id } = req.params;
      const tenantId = (esSuperAdmin && req.body.tenant_id)
        ? String(req.body.tenant_id)
        : req.user?.tenantId || req.tenantId;

      if (!tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'Debes adjuntar un archivo de imagen válido (JPG, PNG o WEBP).',
        });
        return;
      }

      const publicUrl = await resolveUploadedFileUrl(req, 'sedes', req.file);

      const actualizada = await SedeModel.update(id, tenantId, {
        imagen_url: publicUrl,
      });

      if (!actualizada) {
        res.status(404).json({
          success: false,
          message: 'Sede no encontrada o no pertenece a tu negocio.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Foto de la sede subida y actualizada exitosamente',
        imagen_url: publicUrl,
        data: actualizada,
      });
    } catch (error: any) {
      console.error('❌ [SedeController.uploadImagen] Error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Error al subir la foto de la sede',
      });
    }
  }

  /**
   * GET /api/v1/public/:slug/sedes
   * Endpoint público para consultar las sedes activas de un negocio por su slug.
   */
  static async getPublicSedes(req: Request, res: Response): Promise<void> {
    try {
      const { slug } = req.params;
      if (!slug || !slug.trim()) {
        res.status(400).json({ success: false, message: 'Slug requerido' });
        return;
      }

      const { rows } = await pool.query(
        `SELECT id, estado_cuenta FROM public.tenants WHERE REPLACE(LOWER(slug_url), '-', '_') = REPLACE(LOWER($1), '-', '_') LIMIT 1`,
        [slug.trim()]
      );

      if (rows.length === 0) {
        res.status(404).json({ success: false, message: 'Negocio no encontrado' });
        return;
      }

      const tenant = rows[0];
      if (tenant.estado_cuenta !== 'ACTIVO') {
        res.status(403).json({ success: false, message: 'Negocio inactivo' });
        return;
      }

      const sedes = await SedeModel.findActiveByTenant(tenant.id);
      res.status(200).json({
        success: true,
        data: sedes,
      });
    } catch (error: any) {
      console.error('❌ [SedeController.getPublicSedes] Error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Error al consultar las sedes del negocio',
      });
    }
  }

  /**
   * POST /api/v1/negocio/sedes/:id/personal
   * Asigna o reasigna una lista de especialistas/personal a una sede del negocio,
   * o bien reasigna a un especialista individual.
   */
  static async assignPersonal(req: Request, res: Response): Promise<void> {
    try {
      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';
      const tenantId = (esSuperAdmin && req.body.tenant_id)
        ? String(req.body.tenant_id)
        : req.user?.tenantId || req.tenantId;

      if (!tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const { id } = req.params;
      const { usuario_ids, usuario_id, sede_id } = req.body;

      if (usuario_id) {
        const targetSedeId = sede_id !== undefined ? (sede_id ? String(sede_id) : null) : (id ? String(id) : null);
        await SedeModel.setUsuarioSede(String(usuario_id), tenantId, targetSedeId);
        res.status(200).json({
          success: true,
          message: 'Especialista reasignado correctamente.',
        });
        return;
      }

      if (Array.isArray(usuario_ids)) {
        await SedeModel.assignPersonal(id, tenantId, usuario_ids.map(String));
        res.status(200).json({
          success: true,
          message: `${usuario_ids.length} especialista(s) asignado(s) a la sede correctamente.`,
        });
        return;
      }

      res.status(400).json({
        success: false,
        message: 'Debes proporcionar una lista de usuario_ids o un usuario_id individual.',
      });
    } catch (error: any) {
      console.error('❌ [SedeController.assignPersonal] Error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Error al asignar el personal a la sede',
      });
    }
  }
}

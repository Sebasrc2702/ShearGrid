import { Request, Response } from 'express';
import { AdminInputError, AdminModel } from '../models/admin.model';
import { pool } from '../config/db';
import { resolveUploadedFileUrl } from '../middlewares/upload.middleware';

export class AdminController {
  static async getTenants(_req: Request, res: Response): Promise<void> {
    try {
      const tenants = await AdminModel.getAllTenants();
      res.status(200).json({ success: true, data: tenants });
    } catch (error) {
      console.error('❌ [AdminController.getTenants] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar las barberías' });
    }
  }

  static async updateTenantEstado(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const { estado_cuenta } = req.body;

      if (!['ACTIVO', 'PAUSADO', 'SUSPENDIDO'].includes(estado_cuenta)) {
        res.status(400).json({
          success: false,
          message: 'Estado de cuenta inválido. Debe ser ACTIVO, PAUSADO o SUSPENDIDO.'
        });
        return;
      }

      const actualizado = await AdminModel.updateTenantEstado(id, estado_cuenta);
      if (!actualizado) {
        res.status(404).json({ success: false, message: 'Barbería no encontrada' });
        return;
      }

      res.status(200).json({
        success: true,
        message: `Estado de la barbería actualizado a ${estado_cuenta}`,
        data: actualizado
      });
    } catch (error) {
      console.error('❌ [AdminController.updateTenantEstado] Error:', error);
      res.status(500).json({ success: false, message: 'Error al actualizar el estado de la barbería' });
    }
  }

  static async createTenant(req: Request, res: Response): Promise<void> {
    try {
      const {
        nombre_comercial,
        slug_url,
        direccion,
        telefono,
        descripcion,
        logo_url,
        banner_url,
        estado_cuenta,
        es_franquicia,
        max_sedes,
        admin_usuario_id,
        usuario_id,
        owner_id,
        admin_nombre,
        admin_correo,
        admin_contrasena,
      } = req.body;

      if (!nombre_comercial || !slug_url) {
        res.status(400).json({ success: false, message: 'Nombre comercial y slug URL son requeridos' });
        return;
      }

      const nuevo = await AdminModel.createTenant({
        nombre_comercial: nombre_comercial.trim(),
        slug_url: slug_url.trim().toLowerCase(),
        direccion,
        telefono,
        descripcion,
        logo_url,
        banner_url,
        estado_cuenta,
        es_franquicia,
        max_sedes,
        admin_usuario_id: admin_usuario_id || usuario_id || owner_id || null,
        usuario_id,
        owner_id,
        admin_nombre,
        admin_correo,
        admin_contrasena,
      });

      res.status(201).json({
        success: true,
        message: 'Barbería creada exitosamente',
        data: nuevo
      });
    } catch (error: any) {
      if (error instanceof AdminInputError) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      console.error('❌ [AdminController.createTenant] Error:', error);
      if (error.code === '23505') {
        res.status(409).json({
          success: false,
          message: 'El slug URL o el correo del administrador ya están registrados en otra barbería.',
        });
        return;
      }
      res.status(500).json({ success: false, message: 'Error al registrar la barbería' });
    }
  }

  static async updateTenant(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const {
        nombre_comercial,
        slug_url,
        direccion,
        telefono,
        descripcion,
        logo_url,
        banner_url,
        estado_cuenta,
        es_franquicia,
        max_sedes,
        admin_usuario_id,
        usuario_id,
        owner_id,
        admin_nombre,
        admin_correo,
        admin_contrasena,
      } = req.body;

      if (!nombre_comercial || !slug_url) {
        res.status(400).json({
          success: false,
          message: 'Nombre comercial y slug URL son obligatorios.',
        });
        return;
      }

      const actualizado = await AdminModel.updateTenant(id, {
        nombre_comercial,
        slug_url,
        direccion,
        telefono,
        descripcion,
        logo_url,
        banner_url,
        estado_cuenta,
        es_franquicia,
        max_sedes,
        admin_usuario_id: admin_usuario_id || usuario_id || owner_id || null,
        usuario_id,
        owner_id,
        admin_nombre,
        admin_correo,
        admin_contrasena,
      });

      if (!actualizado) {
        res.status(404).json({ success: false, message: 'Barbería no encontrada.' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Barbería actualizada exitosamente.',
        data: actualizado,
      });
    } catch (error: any) {
      if (error instanceof AdminInputError) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      console.error('❌ [AdminController.updateTenant] Error:', error);
      if (error.code === '23505') {
        res.status(409).json({
          success: false,
          message: 'El slug URL ya está siendo utilizado por otra barbería.',
        });
        return;
      }
      res.status(500).json({
        success: false,
        message: 'Error al actualizar los datos de la barbería.',
      });
    }
  }

  static async uploadTenantLogo(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se recibió ningún archivo de imagen válido para el logo.',
        });
        return;
      }

      const publicLogoUrl = await resolveUploadedFileUrl(req, 'logos', req.file);
      const { rows } = await pool.query(
        `UPDATE tenants
         SET logo_url = $1, updated_at = clock_timestamp()
         WHERE id = $2
         RETURNING id, nombre_comercial, slug_url, estado_cuenta, logo_url, banner_url, direccion, telefono, descripcion, updated_at`,
        [publicLogoUrl, id]
      );

      if (rows.length === 0) {
        res.status(404).json({ success: false, message: 'Barbería no encontrada.' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Logo de la barbería actualizado exitosamente.',
        data: rows[0],
        logo_url: publicLogoUrl,
      });
    } catch (error: any) {
      console.error('❌ [AdminController.uploadTenantLogo] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error interno al subir el logo de la barbería.',
      });
    }
  }

  /**
   * POST /api/v1/admin/upload/logo
   * Sube de forma síncrona el archivo de logo a Supabase Storage y retorna su URL pública absoluta.
   */
  static async uploadLogoFile(req: Request, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se recibió ningún archivo de imagen válido para el logo.',
        });
        return;
      }

      const publicLogoUrl = await resolveUploadedFileUrl(req, 'logos', req.file);
      res.status(200).json({
        success: true,
        message: 'Logo subido exitosamente a Supabase Storage.',
        logo_url: publicLogoUrl,
        data: { logo_url: publicLogoUrl },
      });
    } catch (error: any) {
      console.error('❌ [AdminController.uploadLogoFile] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error al subir el logo a Supabase Storage.',
      });
    }
  }

  /**
   * POST /api/v1/admin/tenants/:id/banner
   * Sube el banner de una barbería específica a Supabase Storage y actualiza tenants.banner_url.
   */
  static async uploadTenantBanner(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se recibió ningún archivo de imagen válido para el banner.',
        });
        return;
      }

      const publicBannerUrl = await resolveUploadedFileUrl(req, 'banners', req.file);
      const { rows } = await pool.query(
        `UPDATE tenants
         SET banner_url = $1, updated_at = clock_timestamp()
         WHERE id = $2
         RETURNING id, nombre_comercial, slug_url, estado_cuenta, logo_url, banner_url, direccion, telefono, descripcion, updated_at`,
        [publicBannerUrl, id]
      );

      if (rows.length === 0) {
        res.status(404).json({ success: false, message: 'Barbería no encontrada.' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Banner de la barbería actualizado exitosamente.',
        data: rows[0],
        banner_url: publicBannerUrl,
      });
    } catch (error: any) {
      console.error('❌ [AdminController.uploadTenantBanner] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error interno al subir el banner de la barbería.',
      });
    }
  }

  /**
   * POST /api/v1/admin/upload/banner
   * Sube de forma síncrona el archivo de banner a Supabase Storage y retorna su URL pública absoluta.
   */
  static async uploadBannerFile(req: Request, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se recibió ningún archivo de imagen válido para el banner.',
        });
        return;
      }

      const publicBannerUrl = await resolveUploadedFileUrl(req, 'banners', req.file);
      res.status(200).json({
        success: true,
        message: 'Banner subido exitosamente a Supabase Storage.',
        banner_url: publicBannerUrl,
        data: { banner_url: publicBannerUrl },
      });
    } catch (error: any) {
      console.error('❌ [AdminController.uploadBannerFile] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error al subir el banner a Supabase Storage.',
      });
    }
  }
}

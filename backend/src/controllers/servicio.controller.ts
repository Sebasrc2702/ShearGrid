import { Request, Response } from 'express';
import { ServicioModel } from '../models/servicio.model';
import { pool } from '../config/db';
import { resolveUploadedFileUrl } from '../middlewares/upload.middleware';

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

function buildServicioUploadUrl(req: Request, filename: string): string {
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.get('host') || `localhost:${process.env.PORT || 3001}`;
  return `${protocol}://${host}/uploads/servicios/${filename}`;
}

export class ServicioController {
  static async uploadImagen(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({
          success: false,
          message: 'Se requiere una barbería asociada para subir imágenes de servicios.',
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se recibió ningún archivo de imagen válido para el servicio.',
        });
        return;
      }

      const publicImagenUrl = await resolveUploadedFileUrl(req, 'servicios', req.file);

      res.status(200).json({
        success: true,
        message: 'Imagen del servicio subida exitosamente.',
        imagen_url: publicImagenUrl,
        data: { imagen_url: publicImagenUrl },
      });
    } catch (error: any) {
      console.error('❌ [ServicioController.uploadImagen] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error interno al subir la imagen del servicio.',
      });
    }
  }
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const esSuperAdmin = (req.user?.rol || '').toUpperCase() === 'SUPERADMIN';
      const tenantId = esSuperAdmin
        ? req.tenantId || (req.query.tenant_id as string) || null
        : req.tenantId || req.user?.tenantId || null;

      if (!esSuperAdmin && !tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const servicios = await ServicioModel.findByTenant(tenantId);
      res.status(200).json({ success: true, data: servicios });
    } catch (error) {
      console.error('❌ [ServicioController.getAll] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar los servicios' });
    }
  }

  static async create(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({ success: false, message: 'Se requiere una barbería (tenant) para registrar servicios' });
        return;
      }

      const { nombre, categoria, duracion_minutos, precio_referencial, precio, descripcion, icono_estilo, imagen_url, popular } = req.body;
      const finalPrecio = precio_referencial !== undefined ? precio_referencial : precio;

      if (!nombre || !duracion_minutos || finalPrecio === undefined) {
        res.status(400).json({
          success: false,
          message: 'Los campos nombre, duración en minutos y precio referencial son obligatorios'
        });
        return;
      }

      if (categoria && String(categoria).trim() !== '') {
        await pool.query(
          `INSERT INTO public.categorias_servicio (tenant_id, nombre, activo)
           VALUES ($1, $2, TRUE)
           ON CONFLICT (tenant_id, nombre) DO NOTHING`,
          [tenantId, String(categoria).trim()]
        ).catch(() => {});
      }

      const nuevo = await ServicioModel.create({
        tenant_id: tenantId,
        nombre: nombre.trim(),
        categoria,
        duracion_minutos: parseInt(duracion_minutos, 10),
        precio_referencial: parseFloat(finalPrecio),
        descripcion,
        icono_estilo,
        imagen_url: imagen_url || null,
        popular: Boolean(popular)
      });

      res.status(201).json({
        success: true,
        message: 'Servicio creado exitosamente en el catálogo',
        data: nuevo
      });
    } catch (error) {
      console.error('❌ [ServicioController.create] Error:', error);
      res.status(500).json({ success: false, message: 'Error al crear el servicio' });
    }
  }

  static async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const esSuperAdmin = (req.user?.rol || '').toUpperCase() === 'SUPERADMIN';
      const tenantId = esSuperAdmin
        ? req.tenantId || (req.body?.tenant_id as string) || null
        : req.tenantId || req.user?.tenantId || null;

      if (!esSuperAdmin && !tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const actualizado = await ServicioModel.update(id, req.body, tenantId);
      if (!actualizado) {
        res.status(404).json({ success: false, message: 'Servicio no encontrado o no pertenece a su barbería' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Servicio actualizado correctamente',
        data: actualizado
      });
    } catch (error) {
      console.error('❌ [ServicioController.update] Error:', error);
      res.status(500).json({ success: false, message: 'Error al actualizar el servicio' });
    }
  }

  static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const esSuperAdmin = (req.user?.rol || '').toUpperCase() === 'SUPERADMIN';
      const tenantId = esSuperAdmin
        ? req.tenantId || null
        : req.tenantId || req.user?.tenantId || null;

      if (!esSuperAdmin && !tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const eliminado = await ServicioModel.delete(id, tenantId);
      if (!eliminado) {
        res.status(404).json({ success: false, message: 'Servicio no encontrado o no autorizado' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Servicio eliminado del catálogo exitosamente'
      });
    } catch (error) {
      console.error('❌ [ServicioController.delete] Error:', error);
      res.status(500).json({ success: false, message: 'Error al eliminar el servicio' });
    }
  }
}

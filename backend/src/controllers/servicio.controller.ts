import { Request, Response } from 'express';
import { ServicioModel } from '../models/servicio.model';
import { pool } from '../config/db';

async function resolveTenantId(req: Request): Promise<string | null> {
  let tenantId = req.tenantId || req.user?.tenantId || (req.headers['x-tenant-id'] as string) || (req.query.tenant_id as string);
  if (!tenantId && req.user?.rol === 'SUPERADMIN') {
    const { rows } = await pool.query("SELECT id FROM tenants ORDER BY created_at ASC LIMIT 1");
    if (rows[0]) {
      tenantId = rows[0].id;
    }
  }
  return tenantId || null;
}

export class ServicioController {
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.rol === 'SUPERADMIN' ? null : (req.tenantId || req.user?.tenantId);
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

      const { nombre, categoria, duracion_minutos, precio_referencial, descripcion, icono_estilo, popular } = req.body;

      if (!nombre || !duracion_minutos || precio_referencial === undefined) {
        res.status(400).json({
          success: false,
          message: 'Los campos nombre, duración en minutos y precio referencial son obligatorios'
        });
        return;
      }

      const nuevo = await ServicioModel.create({
        tenant_id: tenantId,
        nombre: nombre.trim(),
        categoria,
        duracion_minutos: parseInt(duracion_minutos, 10),
        precio_referencial: parseFloat(precio_referencial),
        descripcion,
        icono_estilo,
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
      const tenantId = req.user?.rol === 'SUPERADMIN' ? null : (req.tenantId || req.user?.tenantId);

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
      const tenantId = req.user?.rol === 'SUPERADMIN' ? null : (req.tenantId || req.user?.tenantId);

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

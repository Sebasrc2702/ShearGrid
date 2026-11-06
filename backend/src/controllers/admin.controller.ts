import { Request, Response } from 'express';
import { AdminModel } from '../models/admin.model';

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
      const { nombre_comercial, slug_url, direccion, telefono } = req.body;
      if (!nombre_comercial || !slug_url) {
        res.status(400).json({ success: false, message: 'Nombre comercial y slug URL son requeridos' });
        return;
      }

      const nuevo = await AdminModel.createTenant({
        nombre_comercial: nombre_comercial.trim(),
        slug_url: slug_url.trim().toLowerCase(),
        direccion,
        telefono
      });

      res.status(201).json({
        success: true,
        message: 'Barbería creada exitosamente',
        data: nuevo
      });
    } catch (error) {
      console.error('❌ [AdminController.createTenant] Error:', error);
      res.status(500).json({ success: false, message: 'Error al registrar la barbería' });
    }
  }
}

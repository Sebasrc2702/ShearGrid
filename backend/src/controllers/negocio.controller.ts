import { Request, Response } from 'express';
import { NegocioModel } from '../models/negocio.model';
import { pool } from '../config/db';

async function resolveTenantId(req: Request): Promise<string | null> {
  let tenantId = req.tenantId || req.user?.tenantId || (req.headers['x-tenant-id'] as string) || (req.query.tenant_id as string);
  if (!tenantId && req.user?.rol?.toUpperCase() === 'SUPERADMIN') {
    // Si es Superadmin y no especificó tenant, obtener la primera barbería activa
    const { rows } = await pool.query("SELECT id FROM tenants ORDER BY created_at ASC LIMIT 1");
    if (rows[0]) {
      tenantId = rows[0].id;
    }
  }
  return tenantId || null;
}

export class NegocioController {
  static async getInfo(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({ success: false, message: 'No se encontró una barbería asociada para consultar.' });
        return;
      }

      const tenant = await NegocioModel.getTenantInfo(tenantId);
      const horarios = await NegocioModel.getHorarios(tenantId);
      const barberos = await NegocioModel.getBarberos(tenantId);

      res.status(200).json({
        success: true,
        data: tenant,
        horarios,
        barberos
      });
    } catch (error) {
      console.error('❌ [NegocioController.getInfo] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar la configuración de la barbería' });
    }
  }

  static async updateInfo(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({ success: false, message: 'No se encontró una barbería asociada para actualizar.' });
        return;
      }

      const actualizado = await NegocioModel.updateTenantInfo(tenantId, req.body);
      res.status(200).json({
        success: true,
        message: 'Datos de la barbería actualizados exitosamente',
        data: actualizado
      });
    } catch (error) {
      console.error('❌ [NegocioController.updateInfo] Error:', error);
      res.status(500).json({ success: false, message: 'Error al actualizar datos de la barbería' });
    }
  }

  static async saveHorario(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({ success: false, message: 'No se encontró una barbería asociada para asignar horarios.' });
        return;
      }

      const { usuario_id, dia_semana, hora_inicio, hora_fin, pausa_inicio, pausa_fin } = req.body;
      if (!usuario_id || dia_semana === undefined || !hora_inicio || !hora_fin) {
        res.status(400).json({ success: false, message: 'Todos los campos de horario son requeridos' });
        return;
      }

      const horario = await NegocioModel.saveHorario(tenantId, {
        usuario_id,
        dia_semana: parseInt(dia_semana, 10),
        hora_inicio,
        hora_fin,
        pausa_inicio: pausa_inicio || null,
        pausa_fin: pausa_fin || null,
      });

      res.status(201).json({
        success: true,
        message: 'Horario guardado correctamente',
        data: horario
      });
    } catch (error) {
      console.error('❌ [NegocioController.saveHorario] Error:', error);
      res.status(500).json({ success: false, message: 'Error al guardar horario de barbero' });
    }
  }
}

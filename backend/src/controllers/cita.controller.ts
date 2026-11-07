import { Request, Response } from 'express';
import { CitaModel } from '../models/cita.model';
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

export class CitaController {
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.rol === 'SUPERADMIN' ? null : (req.tenantId || req.user?.tenantId);
      const { fecha, barbero_id, estado } = req.query as { fecha?: string; barbero_id?: string; estado?: string };

      // Si el rol es BARBER, limitar por defecto a ver sus propias citas
      const filtroBarbero = req.user?.rol === 'BARBER' ? req.user.sub : barbero_id;

      const citas = await CitaModel.findByTenant(tenantId, {
        fecha,
        barbero_id: filtroBarbero,
        estado
      });

      res.status(200).json({ success: true, data: citas });
    } catch (error) {
      console.error('❌ [CitaController.getAll] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar la agenda de citas' });
    }
  }

  static async create(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({ success: false, message: 'Se requiere una barbería activa para agendar citas' });
        return;
      }

      const {
        barbero_id,
        servicio_id,
        fecha,
        hora_inicio,
        hora_fin,
        cliente_nombre,
        cliente_telefono,
        cliente_correo,
        notas,
        estado,
        tipo_evento
      } = req.body;

      if (!barbero_id || !fecha || !hora_inicio) {
        res.status(400).json({
          success: false,
          message: 'Debe especificar barbero, fecha y hora de inicio'
        });
        return;
      }

      let finalHoraFin = hora_fin;
      if (!finalHoraFin) {
        let duracion = 30;
        if (servicio_id) {
          const { rows: srvRows } = await pool.query(
            'SELECT duracion_minutos FROM servicios WHERE id = $1',
            [servicio_id]
          );
          if (srvRows[0]?.duracion_minutos) {
            duracion = Number(srvRows[0].duracion_minutos);
          }
        }
        const [h, m] = String(hora_inicio).split(':').map(Number);
        const totalMin = h * 60 + m + duracion;
        const finH = Math.floor(totalMin / 60).toString().padStart(2, '0');
        const finM = (totalMin % 60).toString().padStart(2, '0');
        finalHoraFin = `${finH}:${finM}`;
      }

      const nuevaCita = await CitaModel.create({
        tenant_id: tenantId,
        barbero_id,
        servicio_id,
        fecha,
        hora_inicio,
        hora_fin: finalHoraFin,
        cliente_nombre,
        cliente_telefono,
        cliente_correo,
        notas,
        estado: estado || 'CONFIRMADA',
        tipo_evento: tipo_evento || 'CITA_CLIENTE'
      });

      res.status(201).json({
        success: true,
        message: 'Cita programada con éxito en la agenda',
        data: nuevaCita
      });
    } catch (error) {
      console.error('❌ [CitaController.create] Error:', error);
      res.status(500).json({ success: false, message: 'Error al registrar la cita' });
    }
  }

  static async updateEstado(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const { estado } = req.body;
      const tenantId = req.user?.rol === 'SUPERADMIN' ? null : (req.tenantId || req.user?.tenantId);

      if (!estado) {
        res.status(400).json({ success: false, message: 'Debe proporcionar el nuevo estado' });
        return;
      }

      const actualizada = await CitaModel.updateEstado(id, estado.toUpperCase(), tenantId);
      if (!actualizada) {
        res.status(404).json({ success: false, message: 'Cita no encontrada o sin permiso' });
        return;
      }

      res.status(200).json({
        success: true,
        message: `Estado de cita actualizado a ${estado.toUpperCase()}`,
        data: actualizada
      });
    } catch (error) {
      console.error('❌ [CitaController.updateEstado] Error:', error);
      res.status(500).json({ success: false, message: 'Error al actualizar el estado de la cita' });
    }
  }

  static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const tenantId = req.user?.rol === 'SUPERADMIN' ? null : (req.tenantId || req.user?.tenantId);

      const eliminada = await CitaModel.delete(id, tenantId);
      if (!eliminada) {
        res.status(404).json({ success: false, message: 'Cita no encontrada o no autorizada' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Cita cancelada y retirada de la agenda exitosamente'
      });
    } catch (error) {
      console.error('❌ [CitaController.delete] Error:', error);
      res.status(500).json({ success: false, message: 'Error al cancelar la cita' });
    }
  }
}

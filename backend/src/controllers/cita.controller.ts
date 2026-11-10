import { Request, Response } from 'express';
import { CitaModel } from '../models/cita.model';
import { pool } from '../config/db';
import { googleCalendarService } from '../services/googleCalendar.service';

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
      const userRole = (req.user?.rol || '').toUpperCase();
      const tenantId = userRole === 'SUPERADMIN' ? null : (req.tenantId || req.user?.tenantId);
      const { fecha, barbero_id, estado } = req.query as { fecha?: string; barbero_id?: string; estado?: string };

      // Si el rol es BARBER, aislar estrictamente por su propio ID
      const filtroBarbero = userRole === 'BARBER' ? String(req.user?.sub) : barbero_id;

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
        barbero_id: rawBarberoId,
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

      const userRole = (req.user?.rol || '').toUpperCase();
      const barbero_id = userRole === 'BARBER' ? String(req.user?.sub) : rawBarberoId;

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

      // Si es una cita de cliente, sincronizar automáticamente en el Google Calendar del barbero asignado
      if ((tipo_evento || 'CITA_CLIENTE') === 'CITA_CLIENTE') {
        try {
          const { rows: metaRows } = await pool.query(
            `SELECT
               u.nombre_completo AS barbero_nombre,
               u.correo AS barbero_correo,
               u.google_refresh_token AS barbero_google_refresh_token,
               t.nombre_comercial AS negocio_nombre,
               t.direccion AS negocio_direccion,
               s.nombre AS servicio_nombre
             FROM public.usuarios u
             LEFT JOIN public.tenants t ON t.id = $2
             LEFT JOIN public.servicios s ON s.id = $3
             WHERE u.id = $1
             LIMIT 1`,
            [barbero_id, tenantId, servicio_id || null]
          );

          const meta = metaRows[0];
          if (meta) {
            const syncResult = await googleCalendarService.syncCita({
              citaId: nuevaCita.id,
              barberoId: barbero_id,
              barberoRefreshToken: meta.barbero_google_refresh_token,
              negocioNombre: meta.negocio_nombre || 'BarberFlow',
              negocioDireccion: meta.negocio_direccion,
              servicioNombre: meta.servicio_nombre || 'Cita en Barbería',
              barberoNombre: meta.barbero_nombre || 'Barbero',
              barberoCorreo: meta.barbero_correo || '',
              clienteNombre: cliente_nombre || 'Cliente',
              clienteTelefono: cliente_telefono,
              clienteCorreo: cliente_correo || '',
              fecha,
              horaInicio: hora_inicio,
              horaFin: finalHoraFin,
              notas: notas || null,
            });
            nuevaCita.google_event_id = syncResult.googleEventId;
          }
        } catch (gcalErr: any) {
          console.warn('⚠️ [CitaController.create] Aviso de sincronización Google Calendar:', gcalErr?.message || gcalErr);
        }
      }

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

      if (estado.toUpperCase() === 'CONFIRMADA' && !actualizada.google_event_id) {
        try {
          const { rows: citaRows } = await pool.query(
            `SELECT 
               c.id, c.fecha::text, c.hora_inicio::text, c.hora_fin::text,
               c.cliente_nombre, c.cliente_correo, c.cliente_telefono, c.notas,
               s.nombre AS servicio_nombre,
               u.id AS barbero_id, u.nombre_completo AS barbero_nombre, u.correo AS barbero_correo,
               u.google_refresh_token AS barbero_google_refresh_token,
               t.nombre_comercial AS negocio_nombre, t.direccion AS negocio_direccion
             FROM citas c
             LEFT JOIN servicios s ON c.servicio_id = s.id
             LEFT JOIN usuarios u ON c.barbero_id = u.id
             LEFT JOIN tenants t ON c.tenant_id = t.id
             WHERE c.id = $1
             LIMIT 1`,
            [id]
          );
          const detalle = citaRows[0];
          if (detalle) {
            const syncResult = await googleCalendarService.syncCita({
              citaId: detalle.id,
              barberoId: detalle.barbero_id,
              barberoRefreshToken: detalle.barbero_google_refresh_token,
              negocioNombre: detalle.negocio_nombre || 'BarberFlow',
              negocioDireccion: detalle.negocio_direccion,
              servicioNombre: detalle.servicio_nombre || 'Corte de Cabello',
              barberoNombre: detalle.barbero_nombre || 'Barbero',
              barberoCorreo: detalle.barbero_correo || '',
              clienteNombre: detalle.cliente_nombre || 'Cliente',
              clienteTelefono: detalle.cliente_telefono,
              clienteCorreo: detalle.cliente_correo || '',
              fecha: detalle.fecha,
              horaInicio: detalle.hora_inicio,
              horaFin: detalle.hora_fin,
              notas: detalle.notas,
            });
            actualizada.google_event_id = syncResult.googleEventId;
          }
        } catch (gcalErr: any) {
          console.warn('⚠️ [CitaController.updateEstado] Aviso de sincronización Google Calendar:', gcalErr?.message || gcalErr);
        }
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

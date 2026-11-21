import { Request, Response } from 'express';
import { CitaModel } from '../models/cita.model';
import { CajaModel } from '../models/caja.model';
import { pool } from '../config/db';
import { googleCalendarService } from '../services/googleCalendar.service';
import { esRolAdministrativo, esRolSuperAdmin } from '../utils/roles';
import {
  AgendaError,
  ESTADOS_QUE_LIBERAN,
  MENSAJE_SOLAPE,
  conAgendaBloqueada,
  conSegundos,
  esErrorDeSolape,
  esFechaValida,
  esHoraValida,
  fromMinutes,
  haySolape,
  toMinutes,
} from '../services/agenda.service';

const ESTADOS_CITA = ['PENDIENTE', 'CONFIRMADA', 'COMPLETADA', 'CANCELADA'];
const TIPOS_EVENTO = ['CITA_CLIENTE', 'BLOQUEO_MANUAL'] as const;
type TipoEvento = (typeof TIPOS_EVENTO)[number];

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

function esRolBarbero(req: Request): boolean {
  return !esRolAdministrativo(req.user?.rol, req.user?.idRol);
}

function esSuperAdminReq(req: Request): boolean {
  return esRolSuperAdmin(req.user?.rol, req.user?.idRol);
}

function tenantDeConsulta(req: Request): string | null {
  return esSuperAdminReq(req)
    ? req.tenantId || (req.query?.tenant_id as string) || null
    : req.tenantId || req.user?.tenantId || null;
}

function responderErrorDeAgenda(res: Response, error: unknown, contexto: string, mensaje500: string): void {
  if (error instanceof AgendaError) {
    res.status(error.status).json({ success: false, message: error.message });
    return;
  }
  if (esErrorDeSolape(error)) {
    res.status(409).json({ success: false, message: MENSAJE_SOLAPE });
    return;
  }
  console.error(`❌ [${contexto}] Error:`, error);
  res.status(500).json({ success: false, message: mensaje500 });
}

export class CitaController {
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = tenantDeConsulta(req);
      if (!esSuperAdminReq(req) && !tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const { fecha, barbero_id, estado } = req.query as { fecha?: string; barbero_id?: string; estado?: string };

      // Si el rol es BARBER, aislar estrictamente por su propio ID
      const filtroBarbero = esRolBarbero(req) ? String(req.user?.sub) : barbero_id;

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
        sede_id,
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

      const barbero_id = esRolBarbero(req) ? String(req.user?.sub) : rawBarberoId;

      if (!barbero_id || !fecha || !hora_inicio) {
        res.status(400).json({
          success: false,
          message: 'Debe especificar barbero, fecha y hora de inicio'
        });
        return;
      }

      if (!esFechaValida(fecha) || !esHoraValida(hora_inicio) || (hora_fin && !esHoraValida(hora_fin))) {
        res.status(400).json({ success: false, message: 'La fecha u hora de la cita no tiene un formato válido.' });
        return;
      }

      const estadoFinal = String(estado || 'CONFIRMADA').toUpperCase();
      if (!ESTADOS_CITA.includes(estadoFinal)) {
        res.status(400).json({ success: false, message: `Estado de cita inválido. Use: ${ESTADOS_CITA.join(', ')}.` });
        return;
      }
      const tipoFinal = String(tipo_evento || 'CITA_CLIENTE').toUpperCase() as TipoEvento;
      if (!TIPOS_EVENTO.includes(tipoFinal)) {
        res.status(400).json({ success: false, message: 'Tipo de evento inválido.' });
        return;
      }

      // El barbero debe ser un usuario activo de esta misma barbería
      const { rows: barberoRows } = await pool.query(
        "SELECT id FROM usuarios WHERE id::text = $1 AND tenant_id = $2 AND UPPER(estado) = 'ACTIVO'",
        [String(barbero_id), tenantId]
      );
      if (barberoRows.length === 0) {
        res.status(400).json({ success: false, message: 'El barbero indicado no pertenece a tu barbería o está inactivo.' });
        return;
      }

      // El servicio (si se indica) también debe ser de esta barbería
      let duracion = 30;
      if (servicio_id) {
        const { rows: srvRows } = await pool.query(
          'SELECT duracion_minutos FROM servicios WHERE id::text = $1 AND tenant_id = $2',
          [String(servicio_id), tenantId]
        );
        if (srvRows.length === 0) {
          res.status(400).json({ success: false, message: 'El servicio indicado no pertenece a tu barbería.' });
          return;
        }
        duracion = Number(srvRows[0].duracion_minutos) || 30;
      }

      const inicioMin = toMinutes(hora_inicio);
      const finMin = hora_fin ? toMinutes(hora_fin) : inicioMin + duracion;
      if (finMin <= inicioMin) {
        res.status(400).json({ success: false, message: 'La hora de fin debe ser posterior a la hora de inicio.' });
        return;
      }
      if (finMin >= 24 * 60) {
        res.status(400).json({ success: false, message: 'La cita debe terminar antes de la medianoche.' });
        return;
      }
      const finalHoraFin = fromMinutes(finMin);
      const horaInicioCorta = String(hora_inicio).substring(0, 5);

      // Bloquea la agenda del barbero ese día, revisa solapes e inserta en la misma transacción
      const nuevaCita = await conAgendaBloqueada(String(barbero_id), fecha, async (db) => {
        const ocupaAgenda = !ESTADOS_QUE_LIBERAN.includes(estadoFinal);
        if (
          ocupaAgenda &&
          (await haySolape(
            { barberoId: String(barbero_id), fecha, horaInicio: horaInicioCorta, horaFin: finalHoraFin },
            db
          ))
        ) {
          throw new AgendaError(409, MENSAJE_SOLAPE);
        }

        return CitaModel.create(
          {
            tenant_id: tenantId,
            sede_id: sede_id ? String(sede_id) : null,
            barbero_id: String(barbero_id),
            servicio_id,
            fecha,
            hora_inicio: conSegundos(horaInicioCorta),
            hora_fin: conSegundos(finalHoraFin),
            cliente_nombre,
            cliente_telefono,
            cliente_correo,
            notas,
            estado: estadoFinal,
            tipo_evento: tipoFinal
          },
          db
        );
      });

      // Si es una cita de cliente, sincronizar en el Google Calendar del barbero (después de guardar)
      if (tipoFinal === 'CITA_CLIENTE' && estadoFinal === 'CONFIRMADA') {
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
              barberoId: String(barbero_id),
              barberoRefreshToken: meta.barbero_google_refresh_token,
              negocioNombre: meta.negocio_nombre || 'ShearGrid',
              negocioDireccion: meta.negocio_direccion,
              servicioNombre: meta.servicio_nombre || 'Cita en Barbería',
              barberoNombre: meta.barbero_nombre || 'Barbero',
              barberoCorreo: meta.barbero_correo || '',
              clienteNombre: cliente_nombre || 'Cliente',
              clienteTelefono: cliente_telefono,
              clienteCorreo: cliente_correo || '',
              fecha,
              horaInicio: horaInicioCorta,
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
      responderErrorDeAgenda(res, error, 'CitaController.create', 'Error al registrar la cita');
    }
  }

  static async updateEstado(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const estado = String(req.body?.estado || '').toUpperCase();
      const tenantId = tenantDeConsulta(req);

      if (!esSuperAdminReq(req) && !tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      if (!ESTADOS_CITA.includes(estado)) {
        res.status(400).json({ success: false, message: `Debe proporcionar un estado válido: ${ESTADOS_CITA.join(', ')}.` });
        return;
      }

      const existente = await CitaModel.findById(id, tenantId);
      if (!existente || (esRolBarbero(req) && String(existente.barbero_id) !== String(req.user?.sub))) {
        res.status(404).json({ success: false, message: 'Cita no encontrada o sin permiso' });
        return;
      }

      // Reactivar una cita cancelada solo si su horario sigue libre
      const estabaLibre = ESTADOS_QUE_LIBERAN.includes(String(existente.estado).toUpperCase());
      if (estabaLibre && !ESTADOS_QUE_LIBERAN.includes(estado) && !/^\d+$/.test(String(id))) {
        const ocupado = await haySolape({
          barberoId: String(existente.barbero_id),
          fecha: existente.fecha,
          horaInicio: existente.hora_inicio.substring(0, 5),
          horaFin: existente.hora_fin.substring(0, 5),
          excluirCitaId: String(existente.id),
        });
        if (ocupado) {
          res.status(409).json({
            success: false,
            message: 'No se puede reactivar la cita: su horario ya está ocupado por otra cita o un bloqueo.',
          });
          return;
        }
      }

      const actualizada = await CitaModel.updateEstado(id, estado, tenantId);
      if (!actualizada) {
        res.status(404).json({ success: false, message: 'Cita no encontrada o sin permiso' });
        return;
      }

      if (estado === 'CONFIRMADA' && !actualizada.google_event_id) {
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
              negocioNombre: detalle.negocio_nombre || 'ShearGrid',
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

      // Regla de Flujo de Caja: registrar movimiento de ingreso en caja ÚNICAMENTE cuando la cita pasa a COMPLETADA
      if (estado === 'COMPLETADA' && String(existente.estado).toUpperCase() !== 'COMPLETADA' && tenantId) {
        try {
          let montoCobro =
            req.body?.monto_total !== undefined && req.body?.monto_total !== null
              ? Number(req.body.monto_total)
              : 0;

          if (montoCobro <= 0 && existente.servicio_id) {
            const { rows: srvRows } = await pool.query(
              'SELECT precio_referencial FROM servicios WHERE id::text = $1::text AND tenant_id = $2::uuid LIMIT 1',
              [String(existente.servicio_id), tenantId]
            );
            if (srvRows.length > 0 && srvRows[0].precio_referencial) {
              montoCobro = Number(srvRows[0].precio_referencial);
            }
          }

          const metodoPago = String(req.body?.metodo_pago || 'EFECTIVO').toUpperCase().trim();

          await CajaModel.createTransaccion(tenantId, {
            cita_id: String(id),
            barbero_id: String(existente.barbero_id),
            servicio_id: existente.servicio_id ? String(existente.servicio_id) : null,
            cliente_nombre: existente.cliente_nombre || 'Cliente Cita',
            monto_total: montoCobro,
            metodo_pago: metodoPago,
            sede_id: existente.sede_id || undefined,
            notas:
              req.body?.notas ||
              `Ingreso automático al completar cita (${existente.fecha} ${existente.hora_inicio || ''})`.trim(),
            fecha: existente.fecha ? String(existente.fecha).substring(0, 10) : undefined,
          });
        } catch (cajaErr: any) {
          console.warn('⚠️ [CitaController.updateEstado] Aviso al registrar ingreso en caja:', cajaErr?.message || cajaErr);
        }
      }

      res.status(200).json({
        success: true,
        message: `Estado de cita actualizado a ${estado}`,
        data: actualizada
      });
    } catch (error) {
      responderErrorDeAgenda(res, error, 'CitaController.updateEstado', 'Error al actualizar el estado de la cita');
    }
  }

  static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const tenantId = tenantDeConsulta(req);

      if (!esSuperAdminReq(req) && !tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      if (esRolBarbero(req)) {
        const existente = await CitaModel.findById(id, tenantId);
        if (!existente || String(existente.barbero_id) !== String(req.user?.sub)) {
          res.status(404).json({ success: false, message: 'Cita no encontrada o no autorizada' });
          return;
        }
      }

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

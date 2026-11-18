import { Request, Response } from 'express';
import { pool } from '../config/db';
import { esRolAdministrativo, esRolSuperAdmin } from '../utils/roles';
import {
  AgendaError,
  MENSAJE_SOLAPE,
  ahoraEnBogota,
  calcularDisponibilidad,
  conAgendaBloqueada,
  conSegundos,
  diasSemanaPara,
  esErrorDeSolape,
  esFechaValida,
  esHoraValida,
  haySolape,
  toMinutes,
} from '../services/agenda.service';

export class BarberoController {
  /**
   * Listar barberos con aislamiento multi-tenant estricto
   * GET /api/v1/barberos
   */
  static async getBarberos(req: Request, res: Response): Promise<void> {
    try {
      const esSuperAdmin = esRolSuperAdmin(req.user?.rol, req.user?.idRol);
      const esAdmin = esRolAdministrativo(req.user?.rol, req.user?.idRol);

      let targetTenantId: string | null = null;
      if (esSuperAdmin) {
        targetTenantId = (req.query.tenant_id as string) || (req.query.tenantId as string) || null;
      } else {
        targetTenantId = req.user?.tenantId || req.tenantId || null;
        if (!targetTenantId) {
          res.status(403).json({
            success: false,
            message: 'Aislamiento Multi-Tenant: El usuario no cuenta con un tenant asignado.',
          });
          return;
        }
      }

      let query = `
        SELECT u.id, u.nombre_completo, u.correo, u.telefono,
               UPPER(COALESCE(r.nombre, u.rol::text, 'BARBER')) AS rol,
               u.estado, u.foto_url, u.tenant_id, t.nombre_comercial AS tenant_nombre,
               COALESCE(u.google_calendar_connected, false) AS google_calendar_connected
        FROM usuarios u
        LEFT JOIN roles r ON u.id_rol = r.id
        LEFT JOIN tenants t ON u.tenant_id = t.id
        WHERE UPPER(COALESCE(r.nombre, u.rol::text, '')) IN ('BARBER', 'OWNER', 'ADMIN')
      `;
      const params: any[] = [];

      if (targetTenantId) {
        params.push(targetTenantId);
        query += ` AND u.tenant_id = $${params.length}`;
      }

      // Seguridad estricta: un barbero (o rol no administrativo) SOLO puede consultar su propio registro
      if (!esAdmin) {
        params.push(String(req.user?.sub || ''));
        query += ` AND u.id::text = $${params.length}`;
      }

      query += ` ORDER BY u.nombre_completo ASC`;

      const { rows } = await pool.query(query, params);

      res.status(200).json({
        success: true,
        data: rows,
      });
    } catch (error) {
      console.error('❌ [BarberoController.getBarberos] Error:', error);
      res.status(500).json({ success: false, message: 'Error interno al consultar barberos' });
    }
  }

  /**
   * Endpoint de Disponibilidad de Horarios (Slots Libres)
   * GET /api/v1/barberos/:id/disponibilidad?fecha=YYYY-MM-DD&servicio_id=UUID
   */
  static async getDisponibilidad(req: Request, res: Response): Promise<void> {
    try {
      const { id: barberoId } = req.params;
      const { fecha, servicio_id } = req.query as { fecha?: string; servicio_id?: string };

      if (!barberoId || !fecha) {
        res.status(400).json({
          success: false,
          message: 'El identificador del barbero (:id) y el parámetro fecha (YYYY-MM-DD) son obligatorios.'
        });
        return;
      }

      // 1. Validar que el barbero exista y esté activo
      const { rows: barberoRows } = await pool.query(`
        SELECT u.id, u.tenant_id, u.nombre_completo, u.correo, u.rol, u.estado, t.nombre_comercial
        FROM usuarios u
        JOIN tenants t ON u.tenant_id = t.id
        WHERE u.id = $1 AND u.estado = 'ACTIVO' AND t.estado_cuenta = 'ACTIVO'
      `, [barberoId]);

      if (barberoRows.length === 0) {
        res.status(404).json({
          success: false,
          message: 'El barbero especificado no fue encontrado o se encuentra inactivo.'
        });
        return;
      }

      const barbero = barberoRows[0];
      const tenantId = barbero.tenant_id;

      // 2. Determinar duración del servicio
      let duracionMinutos = 30;
      let servicioInfo: any = null;

      if (servicio_id) {
        const { rows: servRows } = await pool.query(`
          SELECT id, nombre, duracion_minutos, precio_referencial::numeric AS precio
          FROM servicios
          WHERE id = $1 AND tenant_id = $2
        `, [servicio_id, tenantId]);

        if (servRows.length > 0) {
          servicioInfo = servRows[0];
          duracionMinutos = servRows[0].duracion_minutos || 30;
        }
      }

      // 3. Horas libres con la misma regla que usa la reserva pública
      const fechaStr = String(fecha).trim();
      if (!esFechaValida(fechaStr)) {
        res.status(400).json({ success: false, message: 'La fecha no es válida.' });
        return;
      }

      const { jornadas, ocupados, disponibles } = await calcularDisponibilidad({
        barberoId,
        fecha: fechaStr,
        duracion: duracionMinutos,
        tenantId,
      });

      res.status(200).json({
        success: true,
        data: {
          barbero: {
            id: barbero.id,
            nombre: barbero.nombre_completo
          },
          fecha: fechaStr,
          dia_semana: diasSemanaPara(fechaStr)[0],
          servicio: servicioInfo,
          duracion_minutos: duracionMinutos,
          jornadas: jornadas.map((j) => ({
            hora_inicio: j.hora_inicio.substring(0, 5),
            hora_fin: j.hora_fin.substring(0, 5)
          })),
          eventos_ocupados_count: ocupados.length,
          slots_disponibles: disponibles,
          ...(jornadas.length === 0
            ? { mensaje: 'El barbero no cuenta con turnos programados para este día de la semana.' }
            : {})
        }
      });
    } catch (error) {
      console.error('❌ [BarberoController.getDisponibilidad] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar disponibilidad del barbero' });
    }
  }

  /**
   * Registra un bloqueo manual en la agenda (ej. cita médica, imprevistos, descansos excepcionales, o almuerzo recurrente)
   * POST /api/v1/barberos/:id/bloqueo
   */
  static async createBloqueoManual(req: Request, res: Response): Promise<void> {
    try {
      const { id: barberoId } = req.params;
      const { tipo, fecha, dias_semana, semanas, hora_inicio, hora_fin, notas } = req.body;

      const esRecurrente =
        String(tipo || '').toUpperCase() === 'RECURRENTE' ||
        (Array.isArray(dias_semana) && dias_semana.length > 0);

      // =========================================================================
      // 1. CASO RECURRENTE: BLOQUEO MASIVO POR DÍAS DE LA SEMANA (EJ. ALMUERZO)
      // =========================================================================
      if (esRecurrente) {
        if (!barberoId || !hora_inicio || !hora_fin) {
          res.status(400).json({
            success: false,
            message: 'Debe especificar barbero (:id), hora_inicio y hora_fin para la pausa recurrente.',
          });
          return;
        }

        if (!esHoraValida(hora_inicio) || !esHoraValida(hora_fin)) {
          res.status(400).json({
            success: false,
            message: 'La hora de inicio u hora de fin no tienen un formato válido (HH:MM).',
          });
          return;
        }

        if (toMinutes(hora_inicio) >= toMinutes(hora_fin)) {
          res.status(400).json({
            success: false,
            message: 'La hora de inicio debe ser anterior a la hora de fin.',
          });
          return;
        }

        const diasArray: number[] = Array.isArray(dias_semana)
          ? dias_semana.map(Number).filter((d) => d >= 1 && d <= 7)
          : [1, 2, 3, 4, 5];

        if (diasArray.length === 0) {
          res.status(400).json({
            success: false,
            message: 'Debe seleccionar al menos un día de la semana (Lunes a Domingo) para la pausa recurrente.',
          });
          return;
        }

        const esSuperAdmin = esRolSuperAdmin(req.user?.rol, req.user?.idRol);
        const esBarbero = !esRolAdministrativo(req.user?.rol, req.user?.idRol);

        if (esBarbero && String(barberoId) !== String(req.user?.sub)) {
          res.status(403).json({
            success: false,
            message: 'Solo puedes registrar pausas o bloqueos en tu propia agenda.',
          });
          return;
        }

        const { rows: barberoRows } = await pool.query(
          "SELECT tenant_id FROM usuarios WHERE id = $1 AND UPPER(estado) = 'ACTIVO'",
          [barberoId]
        );

        if (barberoRows.length === 0) {
          res.status(404).json({ success: false, message: 'Barbero no encontrado o inactivo.' });
          return;
        }

        const barberoTenantId = barberoRows[0].tenant_id;
        const jwtTenantId = req.user?.tenantId;

        if (!esSuperAdmin && (!jwtTenantId || String(barberoTenantId) !== String(jwtTenantId))) {
          res.status(403).json({
            success: false,
            message: 'Aislamiento Multi-Tenant: no tiene autorización para registrar bloqueos sobre este barbero.',
          });
          return;
        }

        const tenantId = esSuperAdmin ? barberoTenantId : jwtTenantId;
        const horaIniFormatted = conSegundos(hora_inicio);
        const horaFinFormatted = conSegundos(hora_fin);
        const motivo = notas && String(notas).trim() ? String(notas).trim() : 'Almuerzo / Pausa Recurrente';

        // 1. Actualizar pausa recurrente fija en horarios_barbero para los días seleccionados
        const diasNormalizados = Array.from(
          new Set(diasArray.flatMap((d) => (d === 7 ? [7, 0] : [d])))
        );
        await pool.query(
          `UPDATE horarios_barbero
           SET pausa_inicio = $1, pausa_fin = $2
           WHERE usuario_id = $3
             AND dia_semana = ANY($4::int[])
             AND ($5::uuid IS NULL OR tenant_id = $5::uuid)`,
          [hora_inicio, hora_fin, barberoId, diasNormalizados, tenantId]
        );

        // Ya NO se generan masivamente registros en citas ni en pausas_bloqueos_horario.
        // La disponibilidad se calcula en tiempo real restando la pausa fija de horarios_barbero.
        res.status(201).json({
          success: true,
          message: `Franja de descanso/almuerzo recurrente guardada como regla de horario para ${diasNormalizados.length} día(s). No satura la base de datos con filas de citas.`,
          data: {
            barbero_id: barberoId,
            dias_semana: diasNormalizados,
            pausa_inicio: hora_inicio,
            pausa_fin: hora_fin,
            notas: motivo,
          },
        });
        return;
      }

      // =========================================================================
      // 2. CASO PUNTUAL: BLOQUEO ESPECÍFICO PARA UNA SOLA FECHA
      // =========================================================================
      if (!barberoId || !fecha || !hora_inicio || !hora_fin) {
        res.status(400).json({
          success: false,
          message: 'Debe especificar barbero (:id), fecha, hora_inicio y hora_fin para el bloqueo',
        });
        return;
      }

      if (!esFechaValida(fecha) || !esHoraValida(hora_inicio) || !esHoraValida(hora_fin)) {
        res.status(400).json({ success: false, message: 'La fecha u hora del bloqueo no tiene un formato válido.' });
        return;
      }
      if (toMinutes(hora_inicio) >= toMinutes(hora_fin)) {
        res.status(400).json({ success: false, message: 'La hora de inicio debe ser anterior a la hora de fin.' });
        return;
      }

      const esSuperAdmin = esRolSuperAdmin(req.user?.rol, req.user?.idRol);
      const esBarbero = !esRolAdministrativo(req.user?.rol, req.user?.idRol);

      // Un barbero solo puede bloquear su propia agenda
      if (esBarbero && String(barberoId) !== String(req.user?.sub)) {
        res.status(403).json({
          success: false,
          message: 'Solo puedes registrar bloqueos en tu propia agenda.',
        });
        return;
      }

      // Obtener tenant del barbero y validar aislamiento multi-tenant con la sesión
      const { rows: barberoRows } = await pool.query(
        "SELECT tenant_id FROM usuarios WHERE id = $1 AND UPPER(estado) = 'ACTIVO'",
        [barberoId]
      );

      if (barberoRows.length === 0) {
        res.status(404).json({ success: false, message: 'Barbero no encontrado o inactivo' });
        return;
      }

      const barberoTenantId = barberoRows[0].tenant_id;
      const jwtTenantId = req.user?.tenantId;

      if (!esSuperAdmin && (!jwtTenantId || String(barberoTenantId) !== String(jwtTenantId))) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: no tiene autorización para registrar bloqueos sobre un barbero de otra barbería.',
        });
        return;
      }

      const tenantId = esSuperAdmin ? barberoTenantId : jwtTenantId;
      const horaIniFormatted = conSegundos(hora_inicio);
      const horaFinFormatted = conSegundos(hora_fin);
      const motivo = notas || 'Bloqueo Manual / Imprevisto';

      const bloqueo = await conAgendaBloqueada(barberoId, fecha, async (db) => {
        if (await haySolape({ barberoId, fecha, horaInicio: hora_inicio, horaFin: hora_fin }, db)) {
          throw new AgendaError(
            409,
            'El bloqueo choca con una cita o con otro bloqueo de esa agenda. Cancela o mueve la cita primero.'
          );
        }

        const { rows } = await db.query(`
          INSERT INTO citas (
            tenant_id, barbero_id, servicio_id, fecha, hora_inicio, hora_fin,
            cliente_nombre, cliente_telefono, cliente_correo, notas,
            estado, tipo_evento
          ) VALUES (
            $1, $2, NULL, $3, $4, $5,
            NULL, NULL, NULL, $6,
            'CONFIRMADA', 'BLOQUEO_MANUAL'
          )
          RETURNING id, barbero_id, fecha::text, hora_inicio::text, hora_fin::text,
                    estado, tipo_evento, notas, created_at
        `, [tenantId, barberoId, fecha, horaIniFormatted, horaFinFormatted, motivo]);

        // Copia en la tabla dedicada public.pausas_bloqueos_horario. Un SAVEPOINT permite reintentar
        // sin la columna "motivo" (no existe en todas las bases) sin abortar la transacción.
        await db.query('SAVEPOINT pausa_con_motivo');
        try {
          await db.query(
            `INSERT INTO public.pausas_bloqueos_horario (tenant_id, barber_id, fecha, hora_inicio, hora_fin, motivo)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [tenantId, barberoId, fecha, horaIniFormatted, horaFinFormatted, motivo]
          );
        } catch {
          await db.query('ROLLBACK TO SAVEPOINT pausa_con_motivo');
          await db.query(
            `INSERT INTO public.pausas_bloqueos_horario (tenant_id, barber_id, fecha, hora_inicio, hora_fin)
             VALUES ($1, $2, $3, $4, $5)`,
            [tenantId, barberoId, fecha, horaIniFormatted, horaFinFormatted]
          );
        }

        return rows[0];
      });

      res.status(201).json({
        success: true,
        message: 'Bloqueo manual registrado exitosamente en la agenda del barbero.',
        data: bloqueo
      });
    } catch (error) {
      if (error instanceof AgendaError) {
        res.status(error.status).json({ success: false, message: error.message });
        return;
      }
      if (esErrorDeSolape(error)) {
        res.status(409).json({ success: false, message: MENSAJE_SOLAPE });
        return;
      }
      console.error('❌ [BarberoController.createBloqueoManual] Error:', error);
      res.status(500).json({ success: false, message: 'Error al registrar bloqueo manual' });
    }
  }
}

import { Request, Response } from 'express';
import { pool } from '../config/db';

export class BarberoController {
  /**
   * Listar barberos con aislamiento multi-tenant estricto
   * GET /api/v1/barberos
   */
  static async getBarberos(req: Request, res: Response): Promise<void> {
    try {
      let targetTenantId: string | null = null;
      if (req.user?.rol?.toUpperCase() === 'SUPERADMIN') {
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
        SELECT u.id, u.nombre_completo, u.correo, u.rol, u.estado, u.foto_url, u.tenant_id, t.nombre_comercial AS tenant_nombre
        FROM usuarios u
        LEFT JOIN tenants t ON u.tenant_id = t.id
        WHERE (u.rol = 'BARBER' OR u.rol = 'OWNER')
      `;
      const params: any[] = [];

      if (targetTenantId) {
        query += ` AND u.tenant_id = $1`;
        params.push(targetTenantId);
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

      // 3. Determinar el día de la semana (0 = Domingo, 1 = Lunes, ..., 6 = Sábado)
      const fechaStr = String(fecha).trim();
      const [year, month, day] = fechaStr.split('-').map(Number);
      const targetDate = new Date(year, month - 1, day);
      const diaSemana = targetDate.getDay(); // 0 a 6

      // 4. Consultar turnos continuos del barbero para este día (con pausas explícitas si están registradas)
      const { rows: jornadas } = await pool.query(`
        SELECT hora_inicio::text, hora_fin::text, pausa_inicio::text, pausa_fin::text
        FROM horarios_barbero
        WHERE usuario_id = $1 
          AND (dia_semana = $2 OR (dia_semana = 7 AND $2 = 0))
        ORDER BY hora_inicio ASC
      `, [barberoId, diaSemana]);

      if (jornadas.length === 0) {
        res.status(200).json({
          success: true,
          data: {
            barbero: { id: barbero.id, nombre: barbero.nombre_completo },
            fecha: fechaStr,
            dia_semana: diaSemana,
            servicio: servicioInfo,
            jornadas: [],
            eventos_ocupados: [],
            slots_disponibles: [],
            mensaje: 'El barbero no cuenta con turnos programados para este día de la semana.'
          }
        });
        return;
      }

      // Convertidores auxiliares de tiempo a minutos
      const toMinutes = (timeStr: string) => {
        const [h, m] = timeStr.split(':').map(Number);
        return h * 60 + m;
      };

      const fromMinutes = (totalMin: number) => {
        const h = Math.floor(totalMin / 60).toString().padStart(2, '0');
        const m = (totalMin % 60).toString().padStart(2, '0');
        return `${h}:${m}`;
      };

      // 5. Consultar eventos ocupados en la tabla 'citas' y en 'pausas_bloqueos_horario' para esa fecha y barbero
      const [{ rows: citasOcupadas }, { rows: pausasTabla }] = await Promise.all([
        pool.query(`
          SELECT 
            id,
            hora_inicio::text,
            hora_fin::text,
            COALESCE(tipo_evento::text, 'CITA_CLIENTE') AS tipo_evento,
            estado,
            cliente_nombre,
            notas
          FROM citas
          WHERE barbero_id = $1
            AND fecha = $2
            AND estado NOT IN ('CANCELADA')
          ORDER BY hora_inicio ASC
        `, [barberoId, fechaStr]),
        pool.query(`
          SELECT
            p.id::text AS id,
            p.hora_inicio::text AS hora_inicio,
            p.hora_fin::text AS hora_fin,
            COALESCE(to_jsonb(p)->>'motivo', 'Pausa / Bloqueo de horario') AS motivo
          FROM public.pausas_bloqueos_horario p
          WHERE p.barber_id = $1
            AND p.fecha = $2
          ORDER BY p.hora_inicio ASC
        `, [barberoId, fechaStr]),
      ]);

      const ocupadosRangos = [
        ...citasOcupadas.map((c) => ({
          id: c.id,
          inicio: toMinutes(c.hora_inicio),
          fin: toMinutes(c.hora_fin),
          tipo_evento: c.tipo_evento,
          motivo: c.tipo_evento === 'BLOQUEO_MANUAL' ? (c.notas || 'Bloqueo Manual') : 'Cita Cliente'
        })),
        ...pausasTabla.map((p) => ({
          id: p.id,
          inicio: toMinutes(p.hora_inicio),
          fin: toMinutes(p.hora_fin),
          tipo_evento: 'BLOQUEO_MANUAL',
          motivo: p.motivo || 'Pausa / Bloqueo de horario'
        })),
      ];

      // 6. Validar hora actual si la fecha es hoy
      const now = new Date();
      const isToday =
        now.getFullYear() === year &&
        now.getMonth() === month - 1 &&
        now.getDate() === day;
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      // 7. Generar slots libres respetando jornadas y descansos
      const slotsDisponibles: string[] = [];
      const step = 30; // Granularidad del slot (ej. cada 30 min)

      for (const jornada of jornadas) {
        const jornadaInicio = toMinutes(jornada.hora_inicio);
        const jornadaFin = toMinutes(jornada.hora_fin);

        for (let slotStart = jornadaInicio; slotStart + duracionMinutos <= jornadaFin; slotStart += step) {
          const slotEnd = slotStart + duracionMinutos;

          // A. Si es hoy y el slot ya pasó o está a menos de 15 min, omitir
          if (isToday && slotStart <= currentMinutes + 15) {
            continue;
          }

          // B. Si el horario tiene una pausa programada explícita (pausa_inicio y pausa_fin), omitir
          if (jornada.pausa_inicio && jornada.pausa_fin) {
            const pIni = toMinutes(jornada.pausa_inicio);
            const pFin = toMinutes(jornada.pausa_fin);
            if (slotStart < pFin && slotEnd > pIni) {
              continue;
            }
          }

          // C. Verificar que no colisione con citas o bloqueos manuales (BLOQUEO_MANUAL)
          // Colisión: slotStart < ocupado.fin && slotEnd > ocupado.inicio
          const colisiona = ocupadosRangos.some(
            (ev) => slotStart < ev.fin && slotEnd > ev.inicio
          );

          if (!colisiona) {
            slotsDisponibles.push(fromMinutes(slotStart));
          }
        }
      }

      res.status(200).json({
        success: true,
        data: {
          barbero: {
            id: barbero.id,
            nombre: barbero.nombre_completo,
            correo: barbero.correo
          },
          fecha: fechaStr,
          dia_semana: diaSemana,
          servicio: servicioInfo,
          duracion_minutos: duracionMinutos,
          jornadas: jornadas.map((j) => ({
            hora_inicio: j.hora_inicio.substring(0, 5),
            hora_fin: j.hora_fin.substring(0, 5)
          })),
          eventos_ocupados_count: ocupadosRangos.length,
          slots_disponibles: slotsDisponibles
        }
      });
    } catch (error) {
      console.error('❌ [BarberoController.getDisponibilidad] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar disponibilidad del barbero' });
    }
  }

  /**
   * Registra un bloqueo manual en la agenda (ej. cita médica, imprevistos, descansos excepcionales)
   * POST /api/v1/barberos/:id/bloqueo
   */
  static async createBloqueoManual(req: Request, res: Response): Promise<void> {
    try {
      const { id: barberoId } = req.params;
      const { fecha, hora_inicio, hora_fin, notas } = req.body;

      if (!barberoId || !fecha || !hora_inicio || !hora_fin) {
        res.status(400).json({
          success: false,
          message: 'Debe especificar barbero (:id), fecha, hora_inicio y hora_fin para el bloqueo'
        });
        return;
      }

      // Obtener tenant del barbero y validar aislamiento multi-tenant con el JWT verificado
      const { rows: barberoRows } = await pool.query(
        "SELECT tenant_id FROM usuarios WHERE id = $1 AND estado = 'ACTIVO'",
        [barberoId]
      );

      if (barberoRows.length === 0) {
        res.status(404).json({ success: false, message: 'Barbero no encontrado o inactivo' });
        return;
      }

      const barberoTenantId = barberoRows[0].tenant_id;
      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';
      const jwtTenantId = req.user?.tenantId;

      if (!esSuperAdmin && (!jwtTenantId || String(barberoTenantId) !== String(jwtTenantId))) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: no tiene autorización para registrar bloqueos sobre un barbero de otra barbería.',
        });
        return;
      }

      const tenantId = esSuperAdmin ? barberoTenantId : jwtTenantId;
      const horaIniFormatted = hora_inicio.length === 5 ? `${hora_inicio}:00` : hora_inicio;
      const horaFinFormatted = hora_fin.length === 5 ? `${hora_fin}:00` : hora_fin;

      const { rows: bloqueo } = await pool.query(`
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
      `, [tenantId, barberoId, fecha, horaIniFormatted, horaFinFormatted, notas || 'Bloqueo Manual / Imprevisto']);

      // Persistir también en la tabla dedicada public.pausas_bloqueos_horario (usando barber_id)
      try {
        await pool.query(
          `INSERT INTO public.pausas_bloqueos_horario (
             tenant_id, barber_id, fecha, hora_inicio, hora_fin, motivo
           ) VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            tenantId,
            barberoId,
            fecha,
            horaIniFormatted,
            horaFinFormatted,
            notas || 'Bloqueo Manual / Imprevisto',
          ]
        );
      } catch {
        try {
          await pool.query(
            `INSERT INTO public.pausas_bloqueos_horario (
               tenant_id, barber_id, fecha, hora_inicio, hora_fin
             ) VALUES ($1, $2, $3, $4, $5)`,
            [tenantId, barberoId, fecha, horaIniFormatted, horaFinFormatted]
          );
        } catch (err2) {
          console.warn('⚠️ [BarberoController.createBloqueoManual] Aviso al insertar en pausas_bloqueos_horario:', err2);
        }
      }

      res.status(201).json({
        success: true,
        message: 'Bloqueo manual registrado exitosamente en la agenda del barbero.',
        data: bloqueo[0]
      });
    } catch (error) {
      console.error('❌ [BarberoController.createBloqueoManual] Error:', error);
      res.status(500).json({ success: false, message: 'Error al registrar bloqueo manual' });
    }
  }
}

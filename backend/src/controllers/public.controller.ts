import { Request, Response } from 'express';
import { pool } from '../config/db';
import { emailService } from '../services/email.service';
import { googleCalendarService } from '../services/googleCalendar.service';

export class PublicController {
  /**
   * Obtiene la información pública de una barbería por su slug (perfil, servicios y barberos)
   * GET /api/v1/public/:slug
   */
  static async getBarberiaBySlug(req: Request, res: Response): Promise<void> {
    try {
      const { slug } = req.params;

      if (!slug) {
        res.status(400).json({ success: false, message: 'El identificador (slug) de la barbería es requerido.' });
        return;
      }

      // 1. Consultar información del tenant (incluyendo descripcion)
      const { rows: tenantRows } = await pool.query(`
        SELECT id, nombre_comercial, slug_url, estado_cuenta, direccion, telefono, descripcion, logo_url, banner_url
        FROM tenants
        WHERE REPLACE(LOWER(slug_url), '-', '_') = REPLACE(LOWER($1), '-', '_')
      `, [slug.trim()]);

      if (tenantRows.length === 0) {
        res.status(404).json({
          success: false,
          message: `La barbería con identificador "${slug}" no fue encontrada.`
        });
        return;
      }

      const tenant = tenantRows[0];

      // 2. Validar que la cuenta esté activa
      if (tenant.estado_cuenta !== 'ACTIVO') {
        res.status(403).json({
          success: false,
          message: 'Esta barbería se encuentra temporalmente inactiva o con servicios pausados.'
        });
        return;
      }

      // 3. Consultar servicios del catálogo (incluyendo imagen_url)
      const { rows: servicios } = await pool.query(`
        SELECT id, nombre, categoria, descripcion, precio_referencial::numeric AS precio, duracion_minutos, icono_estilo, imagen_url, popular
        FROM servicios
        WHERE tenant_id = $1
        ORDER BY popular DESC, nombre ASC
      `, [tenant.id]);

      // 4. Consultar barberos activos de la barbería
      const { rows: barberos } = await pool.query(`
        SELECT id, nombre_completo, correo, foto_url, rol
        FROM usuarios
        WHERE tenant_id = $1 AND estado = 'ACTIVO' AND rol IN ('BARBER', 'OWNER')
        ORDER BY nombre_completo ASC
      `, [tenant.id]);

      // 5. Consultar jornadas semanales configuradas
      const { rows: horarios } = await pool.query(`
        SELECT dia_semana, usuario_id, hora_inicio::text, hora_fin::text
        FROM horarios_barbero
        WHERE tenant_id = $1
      `, [tenant.id]);

      res.status(200).json({
        success: true,
        data: {
          tenant,
          servicios,
          barberos,
          horarios
        }
      });
    } catch (error) {
      console.error('❌ [PublicController.getBarberiaBySlug] Error:', error);
      res.status(500).json({ success: false, message: 'Error interno al consultar la información de la barbería.' });
    }
  }

  /**
   * Consulta los bloques horarios disponibles para un barbero en una fecha dada
   * GET /api/v1/public/:slug/disponibilidad?barbero_id=...&fecha=YYYY-MM-DD&duracion_minutos=30
   */
  static async getDisponibilidad(req: Request, res: Response): Promise<void> {
    try {
      const { slug } = req.params;
      const { barbero_id, fecha, duracion_minutos } = req.query;

      if (!barbero_id || !fecha) {
        res.status(400).json({
          success: false,
          message: 'Los parámetros barbero_id y fecha (YYYY-MM-DD) son obligatorios.'
        });
        return;
      }

      // 1. Obtener tenant
      const { rows: tenantRows } = await pool.query(
        "SELECT id FROM tenants WHERE REPLACE(LOWER(slug_url), '-', '_') = REPLACE(LOWER($1), '-', '_') AND estado_cuenta = 'ACTIVO'",
        [slug.trim()]
      );
      if (tenantRows.length === 0) {
        res.status(404).json({ success: false, message: 'Barbería no encontrada o inactiva.' });
        return;
      }
      const tenantId = tenantRows[0].id;

      // 2. Determinar día de la semana (1 = Lunes, 2 = Martes, ..., 7 = Domingo)
      const fechaStr = String(fecha);
      const [year, month, day] = fechaStr.split('-').map(Number);
      const targetDate = new Date(year, month - 1, day);
      const jsDay = targetDate.getDay(); // 0 = Domingo, 1 = Lunes ... 6 = Sábado
      const diaSemana = jsDay === 0 ? 7 : jsDay;

      // 3. Consultar jornada configurada del barbero para este día (con pausas explícitas si están configuradas)
      const { rows: horarios } = await pool.query(`
        SELECT hora_inicio::text, hora_fin::text, pausa_inicio::text, pausa_fin::text
        FROM horarios_barbero
        WHERE tenant_id = $1 AND usuario_id = $2 AND (dia_semana = $3 OR (dia_semana = 0 AND $3 = 7))
        ORDER BY hora_inicio ASC
      `, [tenantId, barbero_id, diaSemana]);

      if (horarios.length === 0) {
        res.status(200).json({
          success: true,
          data: {
            disponibles: [],
            mensaje: 'El barbero seleccionado no tiene jornada laboral configurada para este día.'
          }
        });
        return;
      }

      const duracion = parseInt(String(duracion_minutos || 30), 10);
      const jornada = horarios[0];

      // Convertir HH:MM a minutos desde medianoche
      const toMinutes = (timeStr: string) => {
        const [h, m] = timeStr.split(':').map(Number);
        return h * 60 + m;
      };

      const fromMinutes = (totalMin: number) => {
        const h = Math.floor(totalMin / 60).toString().padStart(2, '0');
        const m = (totalMin % 60).toString().padStart(2, '0');
        return `${h}:${m}`;
      };

      const inicioJornadaMin = toMinutes(jornada.hora_inicio);
      const finJornadaMin = toMinutes(jornada.hora_fin);

      // 4. Consultar citas existentes del barbero para ese día que no estén canceladas
      const { rows: citasExistentes } = await pool.query(`
        SELECT hora_inicio::text, hora_fin::text
        FROM citas
        WHERE tenant_id = $1 
          AND barbero_id = $2 
          AND fecha = $3 
          AND estado NOT IN ('CANCELADA')
      `, [tenantId, barbero_id, fechaStr]);

      const citasRangos = citasExistentes.map((c) => ({
        inicio: toMinutes(c.hora_inicio),
        fin: toMinutes(c.hora_fin)
      }));

      // 5. Validar hora actual si la fecha es hoy
      const now = new Date();
      const isToday = 
        now.getFullYear() === year && 
        now.getMonth() === month - 1 && 
        now.getDate() === day;
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      // 6. Generar bloques de tiempo discretos (intervalos de 30 mins)
      const disponibles: string[] = [];
      const step = 30; // Bloque base de búsqueda

      for (let slotStart = inicioJornadaMin; slotStart + duracion <= finJornadaMin; slotStart += step) {
        const slotEnd = slotStart + duracion;

        // Si es hoy y el slot ya pasó, omitirlo
        if (isToday && slotStart <= currentMinutes + 15) {
          continue;
        }

        // Si existe pausa explícita configurada (pausa_inicio y pausa_fin), omitir
        if (jornada.pausa_inicio && jornada.pausa_fin) {
          const pIni = toMinutes(jornada.pausa_inicio);
          const pFin = toMinutes(jornada.pausa_fin);
          if (slotStart < pFin && slotEnd > pIni) {
            continue;
          }
        }

        // Validar si solapa con alguna cita o bloqueo manual existente
        // Solape ocurre cuando: slotStart < cita.fin && slotEnd > cita.inicio
        const solapa = citasRangos.some(
          (c) => slotStart < c.fin && slotEnd > c.inicio
        );

        if (!solapa) {
          disponibles.push(fromMinutes(slotStart));
        }
      }

      res.status(200).json({
        success: true,
        data: {
          disponibles,
          jornada: {
            hora_inicio: jornada.hora_inicio,
            hora_fin: jornada.hora_fin
          }
        }
      });
    } catch (error) {
      console.error('❌ [PublicController.getDisponibilidad] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar disponibilidad.' });
    }
  }

  /**
   * Crea una nueva reserva en estado PENDIENTE y dispara correos de validación
   * POST /api/v1/public/:slug/reservar
   */
  static async reservarCita(req: Request, res: Response): Promise<void> {
    try {
      const { slug } = req.params;
      const {
        servicio_id,
        barbero_id,
        fecha,
        hora_inicio,
        cliente_nombre,
        cliente_telefono,
        cliente_correo,
        notas
      } = req.body;

      // 1. Validaciones de presencia
      if (!servicio_id || !barbero_id || !fecha || !hora_inicio) {
        res.status(400).json({
          success: false,
          message: 'Servicio, barbero, fecha y hora de inicio son requeridos.'
        });
        return;
      }

      if (!cliente_nombre || !cliente_telefono || !cliente_correo) {
        res.status(400).json({
          success: false,
          message: 'Debe ingresar nombre completo, teléfono y correo electrónico del cliente.'
        });
        return;
      }

      // Validar formato de correo básico
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cliente_correo.trim())) {
        res.status(400).json({
          success: false,
          message: 'El correo electrónico proporcionado no tiene un formato válido.'
        });
        return;
      }

      // 2. Obtener tenant
      const { rows: tenantRows } = await pool.query(
        "SELECT id, nombre_comercial, slug_url, estado_cuenta FROM tenants WHERE REPLACE(LOWER(slug_url), '-', '_') = REPLACE(LOWER($1), '-', '_')",
        [slug.trim()]
      );
      if (tenantRows.length === 0) {
        res.status(404).json({ success: false, message: 'Barbería no encontrada.' });
        return;
      }
      const tenant = tenantRows[0];
      if (tenant.estado_cuenta !== 'ACTIVO') {
        res.status(403).json({ success: false, message: 'La barbería no está disponible para recibir reservas.' });
        return;
      }

      // 3. Consultar servicio para obtener duración
      const { rows: servicioRows } = await pool.query(
        "SELECT id, nombre, duracion_minutos, precio_referencial FROM servicios WHERE id = $1 AND tenant_id = $2",
        [servicio_id, tenant.id]
      );
      if (servicioRows.length === 0) {
        res.status(404).json({ success: false, message: 'El servicio seleccionado no está disponible.' });
        return;
      }
      const servicio = servicioRows[0];
      const duracion = servicio.duracion_minutos || 30;

      // 4. Consultar datos del barbero
      const { rows: barberoRows } = await pool.query(
        "SELECT id, nombre_completo, correo FROM usuarios WHERE id = $1 AND tenant_id = $2 AND estado = 'ACTIVO'",
        [barbero_id, tenant.id]
      );
      if (barberoRows.length === 0) {
        res.status(404).json({ success: false, message: 'El barbero seleccionado no está disponible.' });
        return;
      }
      const barbero = barberoRows[0];

      // 5. Calcular hora_fin
      const [h, m] = hora_inicio.split(':').map(Number);
      const totalFinMin = h * 60 + m + duracion;
      const finH = Math.floor(totalFinMin / 60).toString().padStart(2, '0');
      const finM = (totalFinMin % 60).toString().padStart(2, '0');
      const hora_fin = `${finH}:${finM}:00`;
      const hora_inicio_formatted = hora_inicio.length === 5 ? `${hora_inicio}:00` : hora_inicio;

      // 6. Verificar que no exista colisión de horarios con citas no canceladas
      const { rows: solapes } = await pool.query(`
        SELECT id FROM citas
        WHERE tenant_id = $1 
          AND barbero_id = $2 
          AND fecha = $3 
          AND estado NOT IN ('CANCELADA')
          AND (hora_inicio < $4 AND hora_fin > $5)
      `, [tenant.id, barbero_id, fecha, hora_fin, hora_inicio_formatted]);

      if (solapes.length > 0) {
        res.status(409).json({
          success: false,
          message: 'El horario seleccionado ya no se encuentra disponible. Por favor elige otro horario.'
        });
        return;
      }

      // 7. Insertar la cita en estado PENDIENTE con su token_confirmacion y tipo_evento
      const { rows: nuevaCita } = await pool.query(`
        INSERT INTO citas (
          tenant_id, barbero_id, servicio_id, fecha, hora_inicio, hora_fin,
          cliente_nombre, cliente_telefono, cliente_correo, notas,
          estado, tipo_evento, token_confirmacion, token_cancelacion
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10,
          'PENDIENTE', 'CITA_CLIENTE', gen_random_uuid(), gen_random_uuid()
        )
        RETURNING id, tenant_id, barbero_id, servicio_id, fecha::text, 
                  hora_inicio::text, hora_fin::text, estado, tipo_evento,
                  cliente_nombre, cliente_telefono, cliente_correo,
                  token_confirmacion, token_cancelacion, notas, created_at
      `, [
        tenant.id,
        barbero_id,
        servicio_id,
        fecha,
        hora_inicio_formatted,
        hora_fin,
        cliente_nombre.trim(),
        cliente_telefono.trim(),
        cliente_correo.trim().toLowerCase(),
        notas || null
      ]);

      const cita = nuevaCita[0];

      // 8. Despacho explícito de correos 100% dinámicos (cliente_correo del formulario y barbero.correo de la BD)
      try {
        await Promise.all([
          emailService.sendClienteConfirmacion({
            clienteNombre: cita.cliente_nombre,
            clienteCorreo: cita.cliente_correo,
            negocioNombre: tenant.nombre_comercial,
            servicioNombre: servicio.nombre,
            barberoNombre: barbero.nombre_completo,
            fecha: cita.fecha,
            horaInicio: cita.hora_inicio.substring(0, 5),
            tokenConfirmacion: cita.token_confirmacion,
          }),
          emailService.sendBarberoNotificacion({
            barberoNombre: barbero.nombre_completo,
            barberoCorreo: barbero.correo,
            negocioNombre: tenant.nombre_comercial,
            servicioNombre: servicio.nombre,
            clienteNombre: cita.cliente_nombre,
            clienteTelefono: cita.cliente_telefono,
            clienteCorreo: cita.cliente_correo,
            fecha: cita.fecha,
            horaInicio: cita.hora_inicio.substring(0, 5),
            notas: cita.notas
          })
        ]);
      } catch (emailErr: any) {
        console.error('❌ [PublicController.reservarCita] Error al despachar correos SMTP:', emailErr?.message || emailErr);
      }

      res.status(201).json({
        success: true,
        message: '¡Reserva solicitada exitosamente! Se ha enviado un correo con tu enlace de confirmación.',
        data: {
          id: cita.id,
          estado: 'PENDIENTE',
          token_confirmacion: cita.token_confirmacion,
          fecha: cita.fecha,
          hora_inicio: cita.hora_inicio.substring(0, 5),
          hora_fin: cita.hora_fin.substring(0, 5),
          servicio_nombre: servicio.nombre,
          barbero_nombre: barbero.nombre_completo,
          barbero_correo: barbero.correo,
          cliente_nombre: cita.cliente_nombre,
          cliente_correo: cita.cliente_correo
        }
      });
    } catch (error) {
      console.error('❌ [PublicController.reservarCita] Error:', error);
      res.status(500).json({ success: false, message: 'Error al procesar la reserva.' });
    }
  }

  /**
   * Endpoint de confirmación preliminar vía token único
   * GET /api/v1/public/confirmar/:token
   */
  static async confirmarReserva(req: Request, res: Response): Promise<void> {
    try {
      const { token } = req.params;

      if (!token) {
        res.status(400).json({ success: false, message: 'El token de confirmación es requerido.' });
        return;
      }

      // 1. Buscar la cita por su token_confirmacion o token_cancelacion
      const { rows } = await pool.query(`
        SELECT 
          c.id, c.tenant_id, c.estado, c.fecha::text, c.hora_inicio::text, c.hora_fin::text,
          c.cliente_nombre, c.cliente_correo, c.cliente_telefono, c.notas, c.google_event_id,
          s.nombre AS servicio_nombre, s.precio_referencial::numeric AS precio_servicio,
          u.id AS barbero_id, u.nombre_completo AS barbero_nombre, u.correo AS barbero_correo,
          t.nombre_comercial AS negocio_nombre, t.direccion AS negocio_direccion, t.telefono AS negocio_telefono,
          t.slug_url
        FROM citas c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN usuarios u ON c.barbero_id = u.id
        LEFT JOIN tenants t ON c.tenant_id = t.id
        WHERE c.token_confirmacion = $1 OR c.token_cancelacion = $1
      `, [token]);

      if (rows.length === 0) {
        res.status(404).json({
          success: false,
          message: 'El enlace o token de confirmación no es válido o ya ha expirado.'
        });
        return;
      }

      const cita = rows[0];
      let googleSyncResult = null;

      // 2. Si la cita estaba en PENDIENTE, cambiar a CONFIRMADA y sincronizar de inmediato con Google Calendar
      if (cita.estado === 'PENDIENTE' || !cita.google_event_id) {
        if (cita.estado === 'PENDIENTE') {
          await pool.query(
            "UPDATE citas SET estado = 'CONFIRMADA', updated_at = clock_timestamp() WHERE id = $1",
            [cita.id]
          );
          cita.estado = 'CONFIRMADA';
        }

        // Inserción 100% desatendida en Google Calendar API (calendar.events.insert)
        try {
          googleSyncResult = await googleCalendarService.syncCita({
            citaId: cita.id,
            negocioNombre: cita.negocio_nombre || 'BarberFlow',
            negocioDireccion: cita.negocio_direccion,
            servicioNombre: cita.servicio_nombre || 'Corte de Cabello',
            barberoNombre: cita.barbero_nombre,
            barberoCorreo: cita.barbero_correo,
            clienteNombre: cita.cliente_nombre || 'Cliente',
            clienteTelefono: cita.cliente_telefono,
            clienteCorreo: cita.cliente_correo,
            fecha: cita.fecha,
            horaInicio: cita.hora_inicio,
            horaFin: cita.hora_fin,
            notas: cita.notas,
          });

          cita.google_event_id = googleSyncResult.googleEventId;
        } catch (gcalErr: any) {
          console.error('❌ [GoogleCalendar] Error durante calendar.events.insert:', gcalErr?.message || gcalErr);
        }

        // Correo informativo de solo lectura al barbero: "Nueva cita agendada automáticamente en tu calendario"
        if (cita.barbero_correo) {
          try {
            await emailService.sendBarberoConfirmadaConGoogle({
              barberoNombre: cita.barbero_nombre,
              barberoCorreo: cita.barbero_correo,
              negocioNombre: cita.negocio_nombre,
              servicioNombre: cita.servicio_nombre,
              clienteNombre: cita.cliente_nombre,
              clienteTelefono: cita.cliente_telefono,
              clienteCorreo: cita.cliente_correo,
              fecha: cita.fecha,
              horaInicio: cita.hora_inicio.substring(0, 5),
              horaFin: cita.hora_fin.substring(0, 5),
              notas: cita.notas,
              googleEventId: cita.google_event_id,
            });
          } catch (mailErr: any) {
            console.error('⚠️ [EmailConfirmada] Error al enviar correo informativo al barbero:', mailErr?.message || mailErr);
          }
        }
      }

      res.status(200).json({
        success: true,
        message: '¡Tu cita ha sido confirmada y sincronizada exitosamente con el calendario!',
        data: {
          ...cita,
          google_event_id: cita.google_event_id,
          google_sync: googleSyncResult
        }
      });
    } catch (error) {
      console.error('❌ [PublicController.confirmarReserva] Error:', error);
      res.status(500).json({ success: false, message: 'Error al confirmar la reserva.' });
    }
  }
}

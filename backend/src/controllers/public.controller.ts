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

      // 4. Consultar barberos activos de la barbería (sin correo: es una respuesta pública)
      const { rows: barberos } = await pool.query(`
        SELECT id, nombre_completo, foto_url, rol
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

      // 6. Consultar pausas y bloqueos activos de horario (cruzando public.pausas_bloqueos_horario con barber_id y citas BLOQUEO_MANUAL)
      const { rows: pausasBloqueos } = await pool.query(`
        SELECT p.id::text AS id, p.barber_id AS barbero_id, p.fecha::text AS fecha, p.hora_inicio::text AS hora_inicio, p.hora_fin::text AS hora_fin, COALESCE(to_jsonb(p)->>'motivo', 'Pausa / Bloqueo') AS motivo
        FROM public.pausas_bloqueos_horario p
        WHERE p.tenant_id = $1
        UNION
        SELECT c.id::text AS id, c.barbero_id, c.fecha::text AS fecha, c.hora_inicio::text AS hora_inicio, c.hora_fin::text AS hora_fin, COALESCE(c.notas, 'Pausa / Bloqueo') AS motivo
        FROM public.citas c
        WHERE c.tenant_id = $1 AND c.tipo_evento = 'BLOQUEO_MANUAL' AND c.estado NOT IN ('CANCELADA')
      `, [tenant.id]);

      res.status(200).json({
        success: true,
        data: {
          tenant,
          servicios,
          barberos,
          horarios,
          pausas_bloqueos: pausasBloqueos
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
      const jornadaPrincipal = horarios[0];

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

      // 4. Consultar tanto citas existentes (incluyendo BLOQUEO_MANUAL) como registros en public.pausas_bloqueos_horario
      const [{ rows: citasExistentes }, { rows: pausasTabla }] = await Promise.all([
        pool.query(`
          SELECT hora_inicio::text, hora_fin::text, COALESCE(tipo_evento::text, 'CITA_CLIENTE') AS tipo_evento, notas
          FROM citas
          WHERE tenant_id = $1 
            AND barbero_id = $2 
            AND fecha = $3 
            AND estado NOT IN ('CANCELADA')
        `, [tenantId, barbero_id, fechaStr]),
        pool.query(`
          SELECT p.hora_inicio::text AS hora_inicio, p.hora_fin::text AS hora_fin, COALESCE(to_jsonb(p)->>'motivo', 'Pausa / Bloqueo') AS motivo
          FROM public.pausas_bloqueos_horario p
          WHERE p.tenant_id = $1
            AND p.barber_id = $2
            AND p.fecha = $3
        `, [tenantId, barbero_id, fechaStr]),
      ]);

      const rangosOcupadosYBloqueados = [
        ...citasExistentes.map((c) => ({
          inicio: toMinutes(c.hora_inicio),
          fin: toMinutes(c.hora_fin),
        })),
        ...pausasTabla.map((p) => ({
          inicio: toMinutes(p.hora_inicio),
          fin: toMinutes(p.hora_fin),
        })),
      ];

      const bloqueosDelDia = [
        ...pausasTabla.map((p) => ({
          hora_inicio: p.hora_inicio.substring(0, 5),
          hora_fin: p.hora_fin.substring(0, 5),
          motivo: p.motivo || 'Pausa / Bloqueo',
        })),
        ...citasExistentes
          .filter((c) => c.tipo_evento === 'BLOQUEO_MANUAL')
          .map((c) => ({
            hora_inicio: c.hora_inicio.substring(0, 5),
            hora_fin: c.hora_fin.substring(0, 5),
            motivo: c.notas || 'Pausa / Bloqueo',
          })),
      ];

      // 5. Validar hora actual si la fecha es hoy
      const now = new Date();
      const isToday = 
        now.getFullYear() === year && 
        now.getMonth() === month - 1 && 
        now.getDate() === day;
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      // 6. Generar bloques de tiempo discretos (intervalos de 30 mins) recorriendo las jornadas del día y excluyendo pausas/bloqueos
      const disponiblesSet = new Set<string>();
      const step = 30;

      for (const jornada of horarios) {
        const inicioJornadaMin = toMinutes(jornada.hora_inicio);
        const finJornadaMin = toMinutes(jornada.hora_fin);

        for (let slotStart = inicioJornadaMin; slotStart + duracion <= finJornadaMin; slotStart += step) {
          const slotEnd = slotStart + duracion;

          // Si es hoy y el slot ya pasó, omitirlo
          if (isToday && slotStart <= currentMinutes + 15) {
            continue;
          }

          // Si existe pausa explícita configurada en horarios_barbero (pausa_inicio y pausa_fin), omitir
          if (jornada.pausa_inicio && jornada.pausa_fin) {
            const pIni = toMinutes(jornada.pausa_inicio);
            const pFin = toMinutes(jornada.pausa_fin);
            if (slotStart < pFin && slotEnd > pIni) {
              continue;
            }
          }

          // Validar si solapa con alguna cita o con pausas_bloqueos_horario
          // Solape ocurre cuando: slotStart < rango.fin && slotEnd > rango.inicio
          const solapa = rangosOcupadosYBloqueados.some(
            (r) => slotStart < r.fin && slotEnd > r.inicio
          );

          if (!solapa) {
            disponiblesSet.add(fromMinutes(slotStart));
          }
        }
      }

      const disponibles = Array.from(disponiblesSet).sort();

      res.status(200).json({
        success: true,
        data: {
          disponibles,
          bloqueos: bloqueosDelDia,
          jornada: {
            hora_inicio: jornadaPrincipal.hora_inicio,
            hora_fin: jornadaPrincipal.hora_fin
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

      // 6. Verificar que no exista colisión de horarios con citas no canceladas ni con pausas_bloqueos_horario
      const [{ rows: solapesCitas }, { rows: solapesPausas }] = await Promise.all([
        pool.query(`
          SELECT id FROM citas
          WHERE tenant_id = $1 
            AND barbero_id = $2 
            AND fecha = $3 
            AND estado NOT IN ('CANCELADA')
            AND (hora_inicio < $4 AND hora_fin > $5)
        `, [tenant.id, barbero_id, fecha, hora_fin, hora_inicio_formatted]),
        pool.query(`
          SELECT p.id FROM public.pausas_bloqueos_horario p
          WHERE p.tenant_id = $1
            AND p.barber_id = $2
            AND p.fecha = $3
            AND (p.hora_inicio < $4 AND p.hora_fin > $5)
        `, [tenant.id, barbero_id, fecha, hora_fin, hora_inicio_formatted]),
      ]);

      if (solapesCitas.length > 0 || solapesPausas.length > 0) {
        res.status(409).json({
          success: false,
          message: 'El horario seleccionado ya no se encuentra disponible o tiene una pausa programada. Por favor elige otro horario.'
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

      // 8. Despacho de correo de confirmación únicamente al cliente.
      // (Se desactivan los correos hacia el barbero para evitar saturación; el barbero gestiona sus citas en Google Calendar).
      try {
        const rawOrigin = (req.headers.origin as string) || '';
        let frontendBaseUrl = rawOrigin;
        if (!frontendBaseUrl && req.headers.referer) {
          try {
            const refUrl = new URL(req.headers.referer as string);
            frontendBaseUrl = refUrl.origin;
          } catch {
            // ignore invalid referer
          }
        }

        await emailService.sendClienteConfirmacion({
          clienteNombre: cita.cliente_nombre,
          clienteCorreo: cita.cliente_correo,
          negocioNombre: tenant.nombre_comercial,
          servicioNombre: servicio.nombre,
          barberoNombre: barbero.nombre_completo,
          fecha: cita.fecha,
          horaInicio: cita.hora_inicio.substring(0, 5),
          tokenConfirmacion: cita.token_confirmacion,
          frontendBaseUrl: frontendBaseUrl || undefined,
        });
      } catch (emailErr: any) {
        console.error('❌ [PublicController.reservarCita] Error al despachar correo SMTP al cliente:', emailErr?.message || emailErr);
      }

      // El token de confirmación solo viaja en el correo: devolverlo aquí permitiría confirmar
      // la cita sin tener acceso al buzón indicado.
      res.status(201).json({
        success: true,
        message: '¡Reserva solicitada exitosamente! Se ha enviado un correo con tu enlace de confirmación.',
        data: {
          id: cita.id,
          estado: 'PENDIENTE',
          fecha: cita.fecha,
          hora_inicio: cita.hora_inicio.substring(0, 5),
          hora_fin: cita.hora_fin.substring(0, 5),
          servicio_nombre: servicio.nombre,
          barbero_nombre: barbero.nombre_completo,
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

      // 1. Buscar la cita por su token_confirmacion o token_cancelacion incluyendo el google_refresh_token del barbero
      const { rows } = await pool.query(`
        SELECT 
          c.id, c.tenant_id, c.estado, c.fecha::text, c.hora_inicio::text, c.hora_fin::text,
          c.cliente_nombre, c.cliente_correo, c.cliente_telefono, c.notas, c.google_event_id,
          s.nombre AS servicio_nombre, s.precio_referencial::numeric AS precio_servicio,
          u.id AS barbero_id, u.nombre_completo AS barbero_nombre, u.correo AS barbero_correo,
          u.google_refresh_token AS barbero_google_refresh_token,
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

      // 2. Si la cita estaba en PENDIENTE, cambiar a CONFIRMADA y sincronizar automáticamente en el Google Calendar del barbero
      if (cita.estado === 'PENDIENTE' || !cita.google_event_id) {
        if (cita.estado === 'PENDIENTE') {
          await pool.query(
            "UPDATE citas SET estado = 'CONFIRMADA', updated_at = clock_timestamp() WHERE id = $1",
            [cita.id]
          );
          cita.estado = 'CONFIRMADA';
        }

        // Inserción 100% desatendida en el calendario primario del barbero asignado usando su google_refresh_token
        try {
          googleSyncResult = await googleCalendarService.syncCita({
            citaId: cita.id,
            barberoId: cita.barbero_id,
            barberoRefreshToken: cita.barbero_google_refresh_token,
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
      }

      // Respuesta pública: solo los campos que muestra la página de confirmación. La fila "cita"
      // contiene datos internos (credenciales de Google del barbero, ids, correos) que no deben salir.
      res.status(200).json({
        success: true,
        message: '¡Tu cita ha sido confirmada y sincronizada exitosamente con el calendario!',
        data: {
          estado: cita.estado,
          fecha: cita.fecha,
          hora_inicio: cita.hora_inicio,
          hora_fin: cita.hora_fin,
          cliente_nombre: cita.cliente_nombre,
          servicio_nombre: cita.servicio_nombre,
          precio_servicio: cita.precio_servicio,
          barbero_nombre: cita.barbero_nombre,
          negocio_nombre: cita.negocio_nombre,
          negocio_direccion: cita.negocio_direccion,
          negocio_telefono: cita.negocio_telefono,
          slug_url: cita.slug_url,
          google_sync: googleSyncResult ? { htmlLink: googleSyncResult.htmlLink ?? null } : null
        }
      });
    } catch (error) {
      console.error('❌ [PublicController.confirmarReserva] Error:', error);
      res.status(500).json({ success: false, message: 'Error al confirmar la reserva.' });
    }
  }
}

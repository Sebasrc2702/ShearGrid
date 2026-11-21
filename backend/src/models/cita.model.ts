import { pool } from '../config/db';
import type { Consultor } from '../services/agenda.service';

export interface CitaDTO {
  id: string;
  tenant_id: string;
  sede_id?: string | null;
  sede_nombre?: string | null;
  barbero_id: string;
  barbero_nombre?: string;
  servicio_id?: string | null;
  servicio_nombre?: string;
  precio_servicio?: number;
  duracion_minutos?: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  estado: string;
  tipo_evento?: 'CITA_CLIENTE' | 'BLOQUEO_MANUAL';
  google_event_id?: string | null;
  token_cancelacion?: string;
  token_confirmacion?: string;
  cliente_nombre?: string | null;
  cliente_telefono?: string | null;
  cliente_correo?: string | null;
  notas?: string | null;
  created_at: string;
  updated_at: string;
}

export class CitaModel {
  static async findByTenant(
    tenantId?: string | null,
    filtros?: { fecha?: string; barbero_id?: string; estado?: string }
  ): Promise<CitaDTO[]> {
    const query = `
      SELECT 
        c.id::text AS id,
        c.tenant_id,
        c.sede_id,
        sd.nombre AS sede_nombre,
        c.barbero_id,
        u.nombre_completo AS barbero_nombre,
        c.servicio_id,
        s.nombre AS servicio_nombre,
        s.precio_referencial::numeric AS precio_servicio,
        s.duracion_minutos,
        c.fecha::text AS fecha,
        c.hora_inicio::text AS hora_inicio,
        c.hora_fin::text AS hora_fin,
        c.estado,
        COALESCE(c.tipo_evento::text, 'CITA_CLIENTE') AS tipo_evento,
        c.google_event_id,
        c.token_cancelacion,
        c.token_confirmacion,
        c.cliente_nombre,
        c.cliente_telefono,
        c.cliente_correo,
        c.notas,
        c.created_at,
        c.updated_at
      FROM citas c
      LEFT JOIN usuarios u ON c.barbero_id = u.id
      LEFT JOIN servicios s ON c.servicio_id = s.id
      LEFT JOIN sedes sd ON c.sede_id = sd.id
      WHERE ($1::uuid IS NULL OR c.tenant_id = $1::uuid)
        AND ($2::date IS NULL OR c.fecha = $2::date)
        AND ($3::uuid IS NULL OR c.barbero_id = $3::uuid)
        AND ($4::text IS NULL OR LOWER(c.estado) = LOWER($4::text))
      ORDER BY c.fecha DESC, c.hora_inicio ASC
    `;

    const values = [
      tenantId || null,
      filtros?.fecha || null,
      filtros?.barbero_id || null,
      filtros?.estado || null,
    ];

    const { rows: citasRows } = await pool.query(query, values);

    // Cruzar con pausas_bloqueos_horario (usando barber_id) sin romper si existen registros puntuales
    if (!filtros?.estado || filtros.estado.toUpperCase() === 'CONFIRMADA') {
      try {
        const { rows: pausasRows } = await pool.query(
          `
          SELECT
            p.id::text AS id,
            p.tenant_id,
            p.barber_id AS barbero_id,
            u.nombre_completo AS barbero_nombre,
            p.fecha::text AS fecha,
            p.hora_inicio::text AS hora_inicio,
            p.hora_fin::text AS hora_fin,
            COALESCE(to_jsonb(p)->>'motivo', 'Pausa / Bloqueo de horario') AS notas,
            p.created_at
          FROM public.pausas_bloqueos_horario p
          LEFT JOIN usuarios u ON p.barber_id = u.id
          WHERE ($1::uuid IS NULL OR p.tenant_id = $1::uuid)
            AND ($2::date IS NULL OR p.fecha = $2::date)
            AND ($3::uuid IS NULL OR p.barber_id = $3::uuid)
          ORDER BY p.fecha DESC, p.hora_inicio ASC
        `,
          [tenantId || null, filtros?.fecha || null, filtros?.barbero_id || null]
        );

        for (const p of pausasRows) {
          const yaExisteEnCitas = citasRows.some(
            (c: any) =>
              c.tipo_evento === 'BLOQUEO_MANUAL' &&
              String(c.barbero_id) === String(p.barbero_id) &&
              String(c.fecha).substring(0, 10) === String(p.fecha).substring(0, 10) &&
              String(c.hora_inicio).substring(0, 5) === String(p.hora_inicio).substring(0, 5) &&
              String(c.hora_fin).substring(0, 5) === String(p.hora_fin).substring(0, 5)
          );

          if (!yaExisteEnCitas) {
            citasRows.push({
              id: String(p.id),
              tenant_id: p.tenant_id,
              barbero_id: p.barbero_id,
              barbero_nombre: p.barbero_nombre || 'Barbero',
              servicio_id: null,
              servicio_nombre: undefined,
              precio_servicio: undefined,
              duracion_minutos: undefined,
              fecha: p.fecha,
              hora_inicio: p.hora_inicio,
              hora_fin: p.hora_fin,
              estado: 'CONFIRMADA',
              tipo_evento: 'BLOQUEO_MANUAL',
              google_event_id: null,
              cliente_nombre: null,
              cliente_telefono: null,
              cliente_correo: null,
              notas: p.notas || 'Pausa / Bloqueo de horario',
              created_at: p.created_at,
              updated_at: p.created_at,
            });
          }
        }
      } catch (err) {
        console.warn('⚠️ [CitaModel.findByTenant] Aviso al consultar pausas_bloqueos_horario:', err);
      }
    }

    return citasRows;
  }

  static async findById(id: string, tenantId?: string | null, db: Consultor = pool): Promise<CitaDTO | null> {
    if (/^\d+$/.test(String(id))) {
      const { rows } = await db.query(
        `
        SELECT
          p.id::text AS id,
          p.tenant_id,
          p.barber_id AS barbero_id,
          u.nombre_completo AS barbero_nombre,
          p.fecha::text AS fecha,
          p.hora_inicio::text AS hora_inicio,
          p.hora_fin::text AS hora_fin,
          COALESCE(to_jsonb(p)->>'motivo', 'Pausa / Bloqueo de horario') AS notas,
          p.created_at
        FROM public.pausas_bloqueos_horario p
        LEFT JOIN usuarios u ON p.barber_id = u.id
        WHERE p.id = $1::int AND ($2::uuid IS NULL OR p.tenant_id = $2::uuid)
      `,
        [Number(id), tenantId || null]
      );
      if (!rows[0]) return null;
      const p = rows[0];
      return {
        id: String(p.id),
        tenant_id: p.tenant_id,
        barbero_id: p.barbero_id,
        barbero_nombre: p.barbero_nombre,
        fecha: p.fecha,
        hora_inicio: p.hora_inicio,
        hora_fin: p.hora_fin,
        estado: 'CONFIRMADA',
        tipo_evento: 'BLOQUEO_MANUAL',
        notas: p.notas,
        created_at: p.created_at,
        updated_at: p.created_at,
      };
    }

    const query = `
      SELECT 
        c.id::text AS id, c.tenant_id, c.sede_id, sd.nombre AS sede_nombre,
        c.barbero_id, u.nombre_completo AS barbero_nombre,
        c.servicio_id, s.nombre AS servicio_nombre, s.precio_referencial::numeric AS precio_servicio,
        c.fecha::text AS fecha, c.hora_inicio::text AS hora_inicio, c.hora_fin::text AS hora_fin,
        c.estado, COALESCE(c.tipo_evento::text, 'CITA_CLIENTE') AS tipo_evento,
        c.google_event_id, c.token_cancelacion, c.token_confirmacion,
        c.cliente_nombre, c.cliente_telefono, c.cliente_correo, c.notas,
        c.created_at, c.updated_at
      FROM citas c
      LEFT JOIN usuarios u ON c.barbero_id = u.id
      LEFT JOIN servicios s ON c.servicio_id = s.id
      LEFT JOIN sedes sd ON c.sede_id = sd.id
      WHERE c.id = $1::uuid AND ($2::uuid IS NULL OR c.tenant_id = $2::uuid)
    `;
    const { rows } = await db.query(query, [id, tenantId || null]);
    return rows[0] || null;
  }

  static async create(data: {
    tenant_id: string;
    sede_id?: string | null;
    barbero_id: string;
    servicio_id?: string;
    fecha: string;
    hora_inicio: string;
    hora_fin: string;
    cliente_nombre?: string;
    cliente_telefono?: string;
    cliente_correo?: string;
    notas?: string;
    estado?: string;
    tipo_evento?: 'CITA_CLIENTE' | 'BLOQUEO_MANUAL';
  }, db: Consultor = pool): Promise<CitaDTO> {
    // Se ejecuta dentro de la transacción de conAgendaBloqueada (db es el cliente de esa transacción)
    const { rows } = await db.query(`
      INSERT INTO citas (
        tenant_id, sede_id, barbero_id, servicio_id, fecha, hora_inicio, hora_fin,
        cliente_nombre, cliente_telefono, cliente_correo, notas, estado, tipo_evento
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::tipo_evento_agenda_enum)
      RETURNING id, tenant_id, sede_id, barbero_id, servicio_id, fecha::text, hora_inicio::text,
                hora_fin::text, estado, tipo_evento::text AS tipo_evento, cliente_nombre, cliente_telefono, cliente_correo,
                google_event_id, token_cancelacion, token_confirmacion, notas, created_at, updated_at
    `, [
      data.tenant_id,
      data.sede_id || null,
      data.barbero_id,
      data.servicio_id || null,
      data.fecha,
      data.hora_inicio,
      data.hora_fin,
      data.cliente_nombre || null,
      data.cliente_telefono || null,
      data.cliente_correo || null,
      data.notas || null,
      data.estado || 'CONFIRMADA',
      data.tipo_evento || 'CITA_CLIENTE'
    ]);

    if (data.tipo_evento === 'BLOQUEO_MANUAL') {
      // Un SAVEPOINT permite reintentar sin la columna "motivo" sin abortar la transacción
      await db.query('SAVEPOINT pausa_con_motivo');
      try {
        await db.query(
          `INSERT INTO public.pausas_bloqueos_horario (
             tenant_id, barber_id, fecha, hora_inicio, hora_fin, motivo
           ) VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            data.tenant_id,
            data.barbero_id,
            data.fecha,
            data.hora_inicio,
            data.hora_fin,
            data.notas || 'Pausa / Bloqueo de horario',
          ]
        );
      } catch {
        await db.query('ROLLBACK TO SAVEPOINT pausa_con_motivo');
        await db.query(
          `INSERT INTO public.pausas_bloqueos_horario (
             tenant_id, barber_id, fecha, hora_inicio, hora_fin
           ) VALUES ($1, $2, $3, $4, $5)`,
          [data.tenant_id, data.barbero_id, data.fecha, data.hora_inicio, data.hora_fin]
        );
      }
    }

    return this.findById(rows[0].id, data.tenant_id, db) as Promise<CitaDTO>;
  }

  static async updateEstado(id: string, estado: string, tenantId?: string | null): Promise<CitaDTO | null> {
    if (/^\d+$/.test(String(id))) {
      if (estado.toUpperCase() === 'CANCELADA') {
        await this.delete(id, tenantId);
      }
      return null;
    }

    const query = tenantId
      ? `UPDATE citas SET estado = $1, updated_at = clock_timestamp() WHERE id = $2::uuid AND tenant_id = $3::uuid RETURNING id, barbero_id, fecha::text AS fecha, hora_inicio::text AS hora_inicio, hora_fin::text AS hora_fin, COALESCE(tipo_evento::text, 'CITA_CLIENTE') AS tipo_evento`
      : `UPDATE citas SET estado = $1, updated_at = clock_timestamp() WHERE id = $2::uuid RETURNING id, barbero_id, fecha::text AS fecha, hora_inicio::text AS hora_inicio, hora_fin::text AS hora_fin, COALESCE(tipo_evento::text, 'CITA_CLIENTE') AS tipo_evento`;
    const params = tenantId ? [estado, id, tenantId] : [estado, id];
    const { rows } = await pool.query(query, params);
    if (!rows[0]) return null;

    if (estado.toUpperCase() === 'CANCELADA' && rows[0].tipo_evento === 'BLOQUEO_MANUAL') {
      try {
        await pool.query(
          `DELETE FROM public.pausas_bloqueos_horario
           WHERE barber_id = $1::uuid AND fecha = $2::date AND hora_inicio = $3::time AND hora_fin = $4::time`,
          [rows[0].barbero_id, rows[0].fecha, rows[0].hora_inicio, rows[0].hora_fin]
        );
      } catch (err) {
        console.warn('⚠️ [CitaModel.updateEstado] Aviso al limpiar pausas_bloqueos_horario:', err);
      }
    }

    return this.findById(id, tenantId);
  }

  static async delete(id: string, tenantId?: string | null): Promise<boolean> {
    if (/^\d+$/.test(String(id))) {
      const selectQuery = tenantId
        ? 'SELECT id, tenant_id, barber_id, fecha::text AS fecha, hora_inicio::text AS hora_inicio, hora_fin::text AS hora_fin FROM public.pausas_bloqueos_horario WHERE id = $1::int AND tenant_id = $2::uuid'
        : 'SELECT id, tenant_id, barber_id, fecha::text AS fecha, hora_inicio::text AS hora_inicio, hora_fin::text AS hora_fin FROM public.pausas_bloqueos_horario WHERE id = $1::int';
      const selectParams = tenantId ? [Number(id), tenantId] : [Number(id)];
      const { rows: pauseRows } = await pool.query(selectQuery, selectParams);

      const delQuery = tenantId
        ? 'DELETE FROM public.pausas_bloqueos_horario WHERE id = $1::int AND tenant_id = $2::uuid'
        : 'DELETE FROM public.pausas_bloqueos_horario WHERE id = $1::int';
      const delRes = await pool.query(delQuery, selectParams);

      if (pauseRows[0]) {
        const p = pauseRows[0];
        await pool.query(
          `DELETE FROM citas
           WHERE barbero_id = $1::uuid AND fecha = $2::date AND hora_inicio = $3::time AND hora_fin = $4::time AND tipo_evento = 'BLOQUEO_MANUAL'`,
          [p.barber_id, p.fecha, p.hora_inicio, p.hora_fin]
        );
      }
      return (delRes.rowCount ?? 0) > 0;
    }

    const existing = await this.findById(id, tenantId);
    const query = tenantId
      ? 'DELETE FROM citas WHERE id = $1::uuid AND tenant_id = $2::uuid'
      : 'DELETE FROM citas WHERE id = $1::uuid';
    const params = tenantId ? [id, tenantId] : [id];
    const { rowCount } = await pool.query(query, params);

    if (existing && existing.tipo_evento === 'BLOQUEO_MANUAL') {
      try {
        await pool.query(
          `DELETE FROM public.pausas_bloqueos_horario
           WHERE barber_id = $1::uuid AND fecha = $2::date AND hora_inicio = $3::time AND hora_fin = $4::time`,
          [existing.barbero_id, existing.fecha, existing.hora_inicio, existing.hora_fin]
        );
      } catch (err) {
        console.warn('⚠️ [CitaModel.delete] Aviso al eliminar de pausas_bloqueos_horario:', err);
      }
    }

    return (rowCount ?? 0) > 0;
  }
}

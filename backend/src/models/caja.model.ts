import { pool } from '../config/db';

export interface TransaccionCaja {
  id: string;
  tenant_id: string;
  sede_id?: string | null;
  sede_nombre?: string | null;
  cita_id?: string | null;
  barbero_id: string;
  barbero_nombre?: string;
  servicio_id?: string | null;
  servicio_nombre?: string;
  cliente_nombre: string;
  monto_total: number;
  metodo_pago: 'EFECTIVO' | 'NEQUI' | 'TRANSFERENCIA' | 'DATAFONO' | string;
  esquema_comision: string;
  porcentaje_barbero: number;
  monto_barbero: number;
  monto_negocio: number;
  estado: string;
  notas?: string | null;
  fecha: string;
  created_at: string;
}

export interface ResumenMetodoPago {
  metodo: string;
  label: string;
  total: number;
  cantidad: number;
}

export interface LiquidacionBarbero {
  barbero_id: string;
  barbero_nombre: string;
  tipo_comision: string;
  porcentaje_barbero: number;
  porcentaje_negocio: number;
  alquiler_silla_fijo: number;
  total_servicios: number;
  total_facturado: number;
  total_a_pagar_barbero: number;
  ganancia_neta_negocio: number;
}

export interface ResumenCajaDiario {
  fecha: string;
  total_general: number;
  total_efectivo: number;
  total_digital: number;
  total_datafono: number;
  cantidad_transacciones: number;
  desglose_metodos: ResumenMetodoPago[];
  liquidaciones_barberos: LiquidacionBarbero[];
}

export class CajaModel {
  /**
   * Crea una nueva transacción de caja y marca la cita como COMPLETADA si aplica.
   */
  static async createTransaccion(
    tenantId: string,
    data: {
      cita_id?: string | null;
      barbero_id: string;
      servicio_id?: string | null;
      cliente_nombre: string;
      monto_total: number;
      metodo_pago: string;
      sede_id?: string | null;
      notas?: string | null;
      monto_barbero?: number;
      monto_negocio?: number;
      fecha?: string;
    }
  ): Promise<TransaccionCaja> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 0. Si viene de una cita, verificar que no tenga ya un cobro/transacción registrada para evitar duplicados
      if (data.cita_id) {
        const dupRes = await client.query(
          `SELECT id FROM transacciones_caja WHERE cita_id::text = $1::text AND tenant_id = $2::uuid LIMIT 1`,
          [data.cita_id, tenantId]
        );
        if (dupRes.rows.length > 0) {
          await client.query('COMMIT');
          const existingTx = await CajaModel.getTransaccionById(tenantId, dupRes.rows[0].id);
          return existingTx!;
        }
      }

      // 1. Obtener datos del barbero para su esquema de comisión si no vienen calculados
      const userRes = await client.query(
        `SELECT id, nombre_completo, COALESCE(tipo_comision, 'PORCENTAJE') AS tipo_comision,
                COALESCE(porcentaje_barbero, 60.00)::float AS porcentaje_barbero,
                COALESCE(porcentaje_negocio, 40.00)::float AS porcentaje_negocio,
                COALESCE(alquiler_silla_fijo, 0)::float AS alquiler_silla_fijo
         FROM usuarios
         WHERE id::text = $1::text`,
        [data.barbero_id]
      );

      const barbero = userRes.rows[0];
      const tipoComision = barbero?.tipo_comision || 'PORCENTAJE';
      const pctBarbero = Number(barbero?.porcentaje_barbero ?? 60.0);
      const montoTotal = Number(data.monto_total);

      let montoBarbero = data.monto_barbero !== undefined ? Number(data.monto_barbero) : 0;
      let montoNegocio = data.monto_negocio !== undefined ? Number(data.monto_negocio) : 0;

      if (data.monto_barbero === undefined || data.monto_negocio === undefined) {
        if (tipoComision === 'ALQUILER_FIJO') {
          montoBarbero = montoTotal;
          montoNegocio = 0;
        } else {
          montoBarbero = Math.round(montoTotal * (pctBarbero / 100));
          montoNegocio = montoTotal - montoBarbero;
        }
      }

      const metodoPago = (data.metodo_pago || 'EFECTIVO').toUpperCase().trim();
      const fecha = data.fecha || new Date().toISOString().split('T')[0];

      // 2. Insertar en transacciones_caja
      const insertQuery = `
        INSERT INTO transacciones_caja (
          tenant_id,
          sede_id,
          cita_id,
          barbero_id,
          servicio_id,
          cliente_nombre,
          monto_total,
          metodo_pago,
          esquema_comision,
          porcentaje_barbero,
          monto_barbero,
          monto_negocio,
          estado,
          notas,
          fecha
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'COMPLETADO', $13, $14)
        RETURNING id::text AS id;
      `;

      const insertValues = [
        tenantId,
        data.sede_id || null,
        data.cita_id || null,
        data.barbero_id,
        data.servicio_id || null,
        data.cliente_nombre.trim(),
        montoTotal,
        metodoPago,
        tipoComision,
        pctBarbero,
        montoBarbero,
        montoNegocio,
        data.notas || null,
        fecha,
      ];

      const resInsert = await client.query(insertQuery, insertValues);
      const transaccionId = resInsert.rows[0].id;

      // 3. Si viene de una cita, actualizar su estado a COMPLETADA
      if (data.cita_id) {
        await client.query(
          `UPDATE citas
           SET estado = 'COMPLETADA', updated_at = clock_timestamp()
           WHERE id::text = $1::text AND tenant_id = $2::uuid`,
          [data.cita_id, tenantId]
        );
      }

      await client.query('COMMIT');

      const transaccion = await CajaModel.getTransaccionById(tenantId, transaccionId);
      return transaccion!;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Obtiene una transacción por ID
   */
  static async getTransaccionById(tenantId: string, id: string): Promise<TransaccionCaja | null> {
    const query = `
      SELECT 
        t.id::text,
        t.tenant_id::text,
        t.cita_id::text,
        t.barbero_id::text,
        u.nombre_completo AS barbero_nombre,
        t.servicio_id::text,
        s.nombre AS servicio_nombre,
        t.cliente_nombre,
        t.monto_total::float,
        t.metodo_pago,
        t.esquema_comision,
        t.porcentaje_barbero::float,
        t.monto_barbero::float,
        t.monto_negocio::float,
        t.estado,
        t.notas,
        t.fecha::text,
        t.created_at::text
      FROM transacciones_caja t
      LEFT JOIN usuarios u ON t.barbero_id = u.id
      LEFT JOIN servicios s ON t.servicio_id = s.id
      WHERE t.id::text = $1::text AND t.tenant_id = $2::uuid;
    `;
    const res = await pool.query(query, [id, tenantId]);
    return res.rows[0] || null;
  }

  /**
   * Obtiene lista de transacciones con filtros (fecha, barbero, método de pago).
   */
  static async getTransacciones(
    tenantId: string,
    filtros: {
      fecha?: string;
      fechaInicio?: string;
      fechaFin?: string;
      barberoId?: string;
      metodoPago?: string;
      limit?: number;
    }
  ): Promise<TransaccionCaja[]> {
    let whereClauses = ['t.tenant_id = $1::uuid'];
    let values: any[] = [tenantId];
    let idx = 2;

    if (filtros.fecha) {
      whereClauses.push(`t.fecha = $${idx}::date`);
      values.push(filtros.fecha);
      idx++;
    } else {
      if (filtros.fechaInicio) {
        whereClauses.push(`t.fecha >= $${idx}::date`);
        values.push(filtros.fechaInicio);
        idx++;
      }
      if (filtros.fechaFin) {
        whereClauses.push(`t.fecha <= $${idx}::date`);
        values.push(filtros.fechaFin);
        idx++;
      }
    }

    if (filtros.barberoId) {
      whereClauses.push(`t.barbero_id::text = $${idx}::text`);
      values.push(filtros.barberoId);
      idx++;
    }

    if (filtros.metodoPago) {
      whereClauses.push(`t.metodo_pago = $${idx}`);
      values.push(filtros.metodoPago.toUpperCase());
      idx++;
    }

    const limitClause = filtros.limit ? `LIMIT ${Math.min(filtros.limit, 200)}` : 'LIMIT 100';

    const query = `
      SELECT 
        t.id::text,
        t.tenant_id::text,
        t.sede_id::text,
        sd.nombre AS sede_nombre,
        t.cita_id::text,
        t.barbero_id::text,
        COALESCE(u.nombre_completo, 'Especialista no asignado') AS barbero_nombre,
        t.servicio_id::text,
        COALESCE(s.nombre, 'Servicio General') AS servicio_nombre,
        t.cliente_nombre,
        t.monto_total::float,
        t.metodo_pago,
        t.esquema_comision,
        t.porcentaje_barbero::float,
        t.monto_barbero::float,
        t.monto_negocio::float,
        t.estado,
        t.notas,
        t.fecha::text,
        t.created_at::text
      FROM transacciones_caja t
      LEFT JOIN usuarios u ON t.barbero_id = u.id
      LEFT JOIN servicios s ON t.servicio_id = s.id
      LEFT JOIN sedes sd ON t.sede_id = sd.id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY t.created_at DESC
      ${limitClause};
    `;

    const res = await pool.query(query, values);
    return res.rows;
  }

  /**
   * Obtiene el resumen financiero diario y la liquidación por barbero para un día específico.
   */
  static async getResumenDiario(tenantId: string, fecha?: string): Promise<ResumenCajaDiario> {
    const targetFecha = fecha || new Date().toISOString().split('T')[0];

    // 1. Desglose por método de pago para el tenant y fecha
    const metodosQuery = `
      SELECT 
        metodo_pago,
        COALESCE(SUM(monto_total), 0)::float AS total,
        COUNT(*)::int AS cantidad
      FROM transacciones_caja
      WHERE tenant_id = $1::uuid AND fecha = $2::date
      GROUP BY metodo_pago;
    `;
    const resMetodos = await pool.query(metodosQuery, [tenantId, targetFecha]);

    const metodosDef = [
      { key: 'EFECTIVO', label: 'Efectivo' },
      { key: 'NEQUI', label: 'Nequi' },
      { key: 'TRANSFERENCIA', label: 'Transferencia Bancaria' },
      { key: 'DATAFONO', label: 'Datáfono (Tarjetas)' },
    ];

    const desgloseMap = new Map<string, { total: number; cantidad: number }>();
    let totalGeneral = 0;
    let totalEfectivo = 0;
    let totalDigital = 0;
    let totalDatafono = 0;
    let cantTotal = 0;

    resMetodos.rows.forEach((r: any) => {
      const rawMetodo = (r.metodo_pago || 'EFECTIVO').toUpperCase().trim();
      // Consolidar PSE y métodos legacy (DAVIPLATA, BRE_B) dentro de TRANSFERENCIA
      const m = ['PSE', 'DAVIPLATA', 'BRE_B'].includes(rawMetodo) ? 'TRANSFERENCIA' : rawMetodo;
      const tot = Number(r.total);
      const cnt = Number(r.cantidad);
      const prev = desgloseMap.get(m) || { total: 0, cantidad: 0 };
      desgloseMap.set(m, { total: prev.total + tot, cantidad: prev.cantidad + cnt });
      totalGeneral += tot;
      cantTotal += cnt;

      if (m === 'EFECTIVO') {
        totalEfectivo += tot;
      } else if (m === 'DATAFONO') {
        totalDatafono += tot;
      } else {
        // Nequi y Transferencia Bancaria
        totalDigital += tot;
      }
    });

    const desglose_metodos: ResumenMetodoPago[] = metodosDef.map((def) => {
      const data = desgloseMap.get(def.key) || { total: 0, cantidad: 0 };
      return {
        metodo: def.key,
        label: def.label,
        total: data.total,
        cantidad: data.cantidad,
      };
    });

    // 2. Liquidación por Barbero
    // Obtenemos todos los barberos del tenant activos o que tengan transacciones hoy
    const liquidacionQuery = `
      SELECT 
        u.id::text AS barbero_id,
        u.nombre_completo AS barbero_nombre,
        COALESCE(u.tipo_comision, 'PORCENTAJE') AS tipo_comision,
        COALESCE(u.porcentaje_barbero, 60.00)::float AS porcentaje_barbero,
        COALESCE(u.porcentaje_negocio, 40.00)::float AS porcentaje_negocio,
        COALESCE(u.alquiler_silla_fijo, 0)::float AS alquiler_silla_fijo,
        COALESCE(COUNT(t.id), 0)::int AS total_servicios,
        COALESCE(SUM(t.monto_total), 0)::float AS total_facturado,
        COALESCE(SUM(t.monto_barbero), 0)::float AS total_a_pagar_barbero,
        COALESCE(SUM(t.monto_negocio), 0)::float AS ganancia_neta_negocio
      FROM usuarios u
      LEFT JOIN transacciones_caja t 
        ON t.barbero_id = u.id 
        AND t.tenant_id = $1::uuid 
        AND t.fecha = $2::date
      WHERE u.tenant_id = $1::uuid 
        AND (u.rol = 'BARBER' OR u.id_rol = 3 OR t.id IS NOT NULL)
      GROUP BY u.id, u.nombre_completo, u.tipo_comision, u.porcentaje_barbero, u.porcentaje_negocio, u.alquiler_silla_fijo
      ORDER BY total_facturado DESC, u.nombre_completo ASC;
    `;

    const resLiquidacion = await pool.query(liquidacionQuery, [tenantId, targetFecha]);

    const liquidaciones_barberos: LiquidacionBarbero[] = resLiquidacion.rows.map((row: any) => ({
      barbero_id: row.barbero_id,
      barbero_nombre: row.barbero_nombre,
      tipo_comision: row.tipo_comision,
      porcentaje_barbero: Number(row.porcentaje_barbero),
      porcentaje_negocio: Number(row.porcentaje_negocio),
      alquiler_silla_fijo: Number(row.alquiler_silla_fijo),
      total_servicios: Number(row.total_servicios),
      total_facturado: Number(row.total_facturado),
      total_a_pagar_barbero: Number(row.total_a_pagar_barbero),
      ganancia_neta_negocio: Number(row.ganancia_neta_negocio),
    }));

    return {
      fecha: targetFecha,
      total_general: totalGeneral,
      total_efectivo: totalEfectivo,
      total_digital: totalDigital,
      total_datafono: totalDatafono,
      cantidad_transacciones: cantTotal,
      desglose_metodos,
      liquidaciones_barberos,
    };
  }
}

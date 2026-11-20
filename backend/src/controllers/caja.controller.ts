import { Request, Response } from 'express';
import { CajaModel } from '../models/caja.model';
import { pool } from '../config/db';

async function resolveTenantId(req: Request): Promise<string | null> {
  if (req.user?.rol?.toUpperCase() !== 'SUPERADMIN') {
    if (req.user?.tenantId) {
      return req.user.tenantId;
    }
    if (req.user?.sub) {
      const { rows } = await pool.query(
        'SELECT tenant_id::text AS tenant_id FROM usuarios WHERE id::text = $1 LIMIT 1',
        [String(req.user.sub)]
      );
      if (rows[0]?.tenant_id) {
        return rows[0].tenant_id;
      }
    }
    return null;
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

export class CajaController {
  /**
   * GET /api/v1/caja/transacciones
   * Lista transacciones de caja con filtros
   */
  static async getTransacciones(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: No se encontró un negocio asociado a esta sesión.',
        });
        return;
      }

      const { fecha, fechaInicio, fechaFin, barberoId, metodoPago, limit } = req.query;

      const transacciones = await CajaModel.getTransacciones(tenantId, {
        fecha: fecha ? String(fecha) : undefined,
        fechaInicio: fechaInicio ? String(fechaInicio) : undefined,
        fechaFin: fechaFin ? String(fechaFin) : undefined,
        barberoId: barberoId ? String(barberoId) : undefined,
        metodoPago: metodoPago ? String(metodoPago) : undefined,
        limit: limit ? parseInt(String(limit), 10) : undefined,
      });

      res.status(200).json({
        success: true,
        data: transacciones,
      });
    } catch (error) {
      console.error('❌ [CajaController.getTransacciones] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al consultar las transacciones de caja.',
      });
    }
  }

  /**
   * POST /api/v1/caja/transacciones
   * Registra un cobro de servicio en caja
   */
  static async createTransaccion(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: No se encontró un negocio asociado a esta sesión.',
        });
        return;
      }

      const {
        cita_id,
        barbero_id,
        servicio_id,
        cliente_nombre,
        monto_total,
        metodo_pago,
        notas,
        monto_barbero,
        monto_negocio,
        fecha,
      } = req.body;

      if (!barbero_id || !cliente_nombre || monto_total === undefined || !metodo_pago) {
        res.status(400).json({
          success: false,
          message: 'Faltan campos obligatorios: barbero_id, cliente_nombre, monto_total y metodo_pago.',
        });
        return;
      }

      const METODOS_PERMITIDOS = [
        'EFECTIVO',
        'NEQUI',
        'TRANSFERENCIA',
        'DATAFONO',
        'PSE',
        'DAVIPLATA',
        'BRE_B',
      ];
      const rawMetodo = String(metodo_pago).toUpperCase().trim();
      if (!METODOS_PERMITIDOS.includes(rawMetodo)) {
        res.status(400).json({
          success: false,
          message: 'Método de pago no válido. Permitidos: EFECTIVO, NEQUI, TRANSFERENCIA, DATAFONO',
        });
        return;
      }
      const metodoNorm = ['PSE', 'DAVIPLATA', 'BRE_B'].includes(rawMetodo)
        ? 'TRANSFERENCIA'
        : rawMetodo;

      const nuevaTransaccion = await CajaModel.createTransaccion(tenantId, {
        cita_id: cita_id || null,
        barbero_id: String(barbero_id),
        servicio_id: servicio_id || null,
        cliente_nombre: String(cliente_nombre).trim(),
        monto_total: Number(monto_total),
        metodo_pago: metodoNorm,
        notas: notas || null,
        monto_barbero: monto_barbero !== undefined ? Number(monto_barbero) : undefined,
        monto_negocio: monto_negocio !== undefined ? Number(monto_negocio) : undefined,
        fecha: fecha || undefined,
      });

      res.status(201).json({
        success: true,
        message: 'Cobro registrado exitosamente en caja.',
        data: nuevaTransaccion,
      });
    } catch (error) {
      console.error('❌ [CajaController.createTransaccion] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al registrar el cobro en caja.',
      });
    }
  }

  /**
   * GET /api/v1/caja/resumen
   * Consulta el flujo de caja, cierre y liquidación diaria
   */
  static async getResumenDiario(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: No se encontró un negocio asociado a esta sesión.',
        });
        return;
      }

      const fecha = (req.query.fecha as string) || new Date().toISOString().split('T')[0];
      const resumen = await CajaModel.getResumenDiario(tenantId, fecha);

      res.status(200).json({
        success: true,
        data: resumen,
      });
    } catch (error) {
      console.error('❌ [CajaController.getResumenDiario] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener el resumen financiero diario.',
      });
    }
  }
}

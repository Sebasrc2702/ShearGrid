import { Request, Response } from 'express';
import { pool } from '../config/db';

export class DashboardController {
  /**
   * GET /api/v1/dashboard/resumen o GET /api/v1/dashboard
   * Métricas y KPIs de la barbería en tiempo real aislados por tenant.
   */
  static async getResumen(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.tenantId || req.user?.tenantId;
      const userRole = (req.user?.rol || '').toUpperCase();
      const filterBarberoId = userRole === 'BARBER' ? String(req.user?.sub || '') : null;

      let tenantInfo: any = { nombre_comercial: 'BarberFlow Studio', estado_cuenta: 'ACTIVO' };
      if (tenantId) {
        const tRes = await pool.query('SELECT nombre_comercial, estado_cuenta FROM tenants WHERE id = $1', [tenantId]);
        if (tRes.rows[0]) tenantInfo = tRes.rows[0];
      }

      // KPIs de servicios
      const serviciosQuery = tenantId
        ? 'SELECT COUNT(*)::int AS total, COALESCE(SUM(precio_referencial), 0)::numeric AS valor_total FROM servicios WHERE tenant_id = $1'
        : 'SELECT COUNT(*)::int AS total, COALESCE(SUM(precio_referencial), 0)::numeric AS valor_total FROM servicios';
      const serviciosParams = tenantId ? [tenantId] : [];
      const { rows: sRows } = await pool.query(serviciosQuery, serviciosParams);
      const serviciosActivos = sRows[0]?.total || 0;
      const valorServicios = parseFloat(sRows[0]?.valor_total || '0');

      // KPIs de barberos
      const barberosQuery = tenantId
        ? `SELECT COUNT(*)::int AS total FROM usuarios WHERE tenant_id = $1 AND (rol = 'BARBER' OR rol = 'OWNER') AND UPPER(COALESCE(rol::text, '')) <> 'SUPERADMIN' AND estado = 'ACTIVO'`
        : `SELECT COUNT(*)::int AS total FROM usuarios WHERE (rol = 'BARBER' OR rol = 'OWNER') AND UPPER(COALESCE(rol::text, '')) <> 'SUPERADMIN' AND estado = 'ACTIVO'`;
      const barberosParams = tenantId ? [tenantId] : [];
      const { rows: bRows } = await pool.query(barberosQuery, barberosParams);
      const barberosActivos = filterBarberoId ? 1 : (bRows[0]?.total || 0);

      // KPIs de citas hoy (aislado por barbero si rol = BARBER, o por sucursal si rol = OWNER)
      const { rows: cHRows } = await pool.query(
        `
          SELECT 
            COUNT(*)::int AS total_hoy,
            COUNT(*) FILTER (WHERE LOWER(c.estado) = 'confirmada')::int AS confirmadas,
            COALESCE(SUM(s.precio_referencial), 0)::numeric AS ingresos_estimados
          FROM citas c
          LEFT JOIN servicios s ON c.servicio_id = s.id
          WHERE ($1::uuid IS NULL OR c.tenant_id = $1::uuid)
            AND ($2::uuid IS NULL OR c.barbero_id = $2::uuid)
            AND c.fecha = CURRENT_DATE
            AND COALESCE(c.tipo_evento::text, 'CITA_CLIENTE') = 'CITA_CLIENTE'
        `,
        [tenantId || null, filterBarberoId || null]
      );
      const citasHoy = cHRows[0]?.total_hoy || 0;
      const citasConfirmadas = cHRows[0]?.confirmadas || 0;
      const ingresosEstimadosHoy = parseFloat(cHRows[0]?.ingresos_estimados || '0');

      // Próximas citas de la jornada (aislado por barbero si rol = BARBER, o por sucursal si rol = OWNER)
      const { rows: proximasCitas } = await pool.query(
        `
          SELECT 
            c.id, c.fecha::text, c.hora_inicio::text, c.hora_fin::text, c.estado,
            c.cliente_nombre, c.cliente_telefono,
            u.nombre_completo AS barbero_nombre,
            s.nombre AS servicio_nombre,
            s.precio_referencial::numeric AS precio_servicio
          FROM citas c
          LEFT JOIN usuarios u ON c.barbero_id = u.id
          LEFT JOIN servicios s ON c.servicio_id = s.id
          WHERE ($1::uuid IS NULL OR c.tenant_id = $1::uuid)
            AND ($2::uuid IS NULL OR c.barbero_id = $2::uuid)
            AND c.fecha >= CURRENT_DATE
            AND COALESCE(c.tipo_evento::text, 'CITA_CLIENTE') = 'CITA_CLIENTE'
          ORDER BY c.fecha ASC, c.hora_inicio ASC
          LIMIT 8
        `,
        [tenantId || null, filterBarberoId || null]
      );

      // Servicios populares
      const popQuery = tenantId
        ? `SELECT id, nombre, categoria, duracion_minutos, precio_referencial::numeric, popular FROM servicios WHERE tenant_id = $1 ORDER BY popular DESC, duracion_minutos ASC LIMIT 5`
        : `SELECT id, nombre, categoria, duracion_minutos, precio_referencial::numeric, popular FROM servicios ORDER BY popular DESC, duracion_minutos ASC LIMIT 5`;
      const popParams = tenantId ? [tenantId] : [];
      const { rows: serviciosPopulares } = await pool.query(popQuery, popParams);

      res.status(200).json({
        success: true,
        data: {
          kpis: {
            citasHoy,
            citasConfirmadas,
            serviciosActivos,
            barberosActivos,
            ingresosEstimadosHoy,
            estadoCuentaTenant: tenantInfo.estado_cuenta,
            nombreTenant: tenantInfo.nombre_comercial,
            // Campos de compatibilidad
            totalProductos: serviciosActivos,
            totalCategorias: 4,
            totalUnidades: barberosActivos,
            totalAlertas: citasHoy,
            valorInventarioVenta: valorServicios,
            totalVentas: ingresosEstimadosHoy,
            totalCompras: ingresosEstimadosHoy * 0.4,
            balanceNeto: ingresosEstimadosHoy * 0.6,
          },
          citasProximas: proximasCitas,
          serviciosPopulares,
          alertasCriticas: []
        }
      });
    } catch (error) {
      console.error('❌ [DashboardController.getResumen] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar las métricas del dashboard' });
    }
  }
}

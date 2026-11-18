import { Request, Response } from 'express';
import { pool } from '../config/db';
import { esRolAdministrativo, esRolSuperAdmin } from '../utils/roles';

export class DashboardController {
  /**
   * GET /api/v1/dashboard/resumen o GET /api/v1/dashboard
   * Métricas y KPIs segmentados estrictamente según el rol del usuario en sesión:
   * - SUPERADMIN: Métricas globales de la plataforma multi-tenant (tenants, usuarios, estado).
   * - BARBER: Métricas personales exclusivas del barbero (ingresos confirmados propios, citas propias, google calendar).
   * - ADMIN / OWNER: Métricas globales de la sucursal (ingresos de todos, citas totales, catálogo y equipo en turno).
   */
  static async getResumen(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.tenantId || req.user?.tenantId;
      const userRole = (req.user?.rol || '').toUpperCase();
      const currentUserId = req.user?.sub ? String(req.user.sub) : null;

      // =========================================================================
      // 1. CASO SUPERADMIN: PANEL GLOBAL MULTI-TENANT
      // =========================================================================
      if (esRolSuperAdmin(req.user?.rol, req.user?.idRol)) {
        const { rows: tRows } = await pool.query(`
          SELECT 
            COUNT(*)::int AS total_tenants,
            COUNT(*) FILTER (WHERE UPPER(COALESCE(estado_cuenta::text, 'ACTIVO')) = 'ACTIVO')::int AS tenants_activos
          FROM tenants
        `);
        const totalTenants = tRows[0]?.total_tenants || 0;
        const tenantsActivos = tRows[0]?.tenants_activos || 0;

        const { rows: uRows } = await pool.query(`
          SELECT 
            COUNT(*)::int AS total_usuarios,
            COUNT(*) FILTER (WHERE UPPER(COALESCE(estado, 'ACTIVO')) = 'ACTIVO')::int AS usuarios_activos
          FROM usuarios
        `);
        const totalUsuarios = uRows[0]?.total_usuarios || 0;
        const usuariosActivos = uRows[0]?.usuarios_activos || 0;

        const { rows: ultimosTenants } = await pool.query(`
          SELECT id, nombre_comercial, COALESCE(slug_url, '') AS slug, telefono, direccion, estado_cuenta::text, created_at
          FROM tenants
          ORDER BY created_at DESC
          LIMIT 10
        `);

        const { rows: ultimosUsuarios } = await pool.query(`
          SELECT 
            u.id, u.nombre_completo, u.correo, u.rol, u.estado, u.created_at,
            t.nombre_comercial AS tenant_nombre
          FROM usuarios u
          LEFT JOIN tenants t ON u.tenant_id = t.id
          ORDER BY u.created_at DESC
          LIMIT 10
        `);

        res.status(200).json({
          success: true,
          rol: 'SUPERADMIN',
          data: {
            kpis: {
              totalTenants,
              tenantsActivos,
              totalUsuarios,
              usuariosActivos,
              nombreTenant: 'Plataforma Global ShearGrid',
            },
            ultimosTenants,
            ultimosUsuarios,
          },
        });
        return;
      }

      // =========================================================================
      // VALIDACIÓN MULTI-TENANT ESTRICTA PARA ROLES DE SUCURSAL (OWNER / BARBER)
      // =========================================================================
      if (!tenantId && (userRole === 'OWNER' || userRole === 'ADMIN')) {
        res.status(200).json({
          success: true,
          rol: userRole,
          sinBarberia: true,
          data: {
            sinBarberia: true,
            kpis: {
              citasHoy: 0,
              citasConfirmadas: 0,
              serviciosActivos: 0,
              barberosActivos: 0,
              ingresosEstimadosHoy: 0,
              estadoCuentaTenant: 'PENDIENTE_REGISTRO',
              nombreTenant: 'Sin barbería registrada',
            },
            barberosList: [],
            citasProximas: [],
            serviciosPopulares: [],
          },
        });
        return;
      }

      // =========================================================================
      // 2. CASO BARBER (O CUALQUIER ROL NO ADMINISTRATIVO): PANEL INDIVIDUAL PRIVADO
      // =========================================================================
      if (!esRolAdministrativo(req.user?.rol, req.user?.idRol)) {
        const barberoId = currentUserId;

        // Obtener estado personal y Google Calendar del barbero (con o sin barbería asignada)
        let barberoInfo: any = { google_calendar_connected: false, estado: 'ACTIVO' };
        if (barberoId) {
          const uRes = tenantId
            ? await pool.query(
                'SELECT nombre_completo, correo, estado, google_calendar_connected FROM usuarios WHERE id = $1 AND tenant_id = $2',
                [barberoId, tenantId]
              )
            : await pool.query(
                'SELECT nombre_completo, correo, estado, google_calendar_connected FROM usuarios WHERE id = $1',
                [barberoId]
              );
          if (uRes.rows[0]) barberoInfo = uRes.rows[0];
        }

        // Nombre de la barbería (o Barbero Independiente si no tiene tenant_id)
        let tenantInfo: any = {
          nombre_comercial: tenantId ? 'ShearGrid Studio' : 'Barbero Independiente',
        };
        if (tenantId) {
          const tRes = await pool.query('SELECT nombre_comercial FROM tenants WHERE id = $1', [tenantId]);
          if (tRes.rows[0]) tenantInfo = tRes.rows[0];
        }

        // Métricas de citas hoy exclusivas del barbero:
        const { rows: cHRows } = await pool.query(
          `
            SELECT 
              COUNT(*)::int AS total_hoy,
              COUNT(*) FILTER (WHERE LOWER(c.estado) = 'confirmada')::int AS confirmadas,
              COALESCE(SUM(CASE WHEN UPPER(c.estado) IN ('CONFIRMADA', 'COMPLETADA') THEN s.precio_referencial ELSE 0 END), 0)::numeric AS ingresos_estimados
            FROM citas c
            LEFT JOIN servicios s ON c.servicio_id = s.id
            WHERE c.barbero_id = $1::uuid
              AND ($2::uuid IS NULL OR c.tenant_id = $2::uuid)
              AND c.fecha = (now() AT TIME ZONE 'America/Bogota')::date
              AND COALESCE(c.tipo_evento::text, 'CITA_CLIENTE') = 'CITA_CLIENTE'
          `,
          [barberoId, tenantId || null]
        );
        const citasHoy = cHRows[0]?.total_hoy || 0;
        const citasConfirmadas = cHRows[0]?.confirmadas || 0;
        const ingresosEstimadosHoy = parseFloat(cHRows[0]?.ingresos_estimados || '0');

        // Agenda de citas de hoy exclusivas del barbero
        const { rows: citasHoyList } = await pool.query(
          `
            SELECT 
              c.id, c.fecha::text, c.hora_inicio::text, c.hora_fin::text, c.estado,
              c.cliente_nombre, c.cliente_telefono, c.cliente_correo,
              s.nombre AS servicio_nombre,
              s.precio_referencial::numeric AS precio_servicio
            FROM citas c
            LEFT JOIN servicios s ON c.servicio_id = s.id
            WHERE c.barbero_id = $1::uuid
              AND ($2::uuid IS NULL OR c.tenant_id = $2::uuid)
              AND c.fecha = (now() AT TIME ZONE 'America/Bogota')::date
              AND COALESCE(c.tipo_evento::text, 'CITA_CLIENTE') = 'CITA_CLIENTE'
            ORDER BY c.hora_inicio ASC
          `,
          [barberoId, tenantId || null]
        );

        res.status(200).json({
          success: true,
          rol: 'BARBER',
          data: {
            kpis: {
              citasHoy,
              citasConfirmadas,
              ingresosEstimadosHoy,
              nombreTenant: tenantInfo.nombre_comercial,
              googleCalendarConnected: Boolean(barberoInfo.google_calendar_connected),
              estadoBarbero: barberoInfo.estado || 'ACTIVO',
            },
            citasProximas: citasHoyList,
          },
        });
        return;
      }

      // =========================================================================
      // 3. CASO ADMIN / OWNER: PANEL GLOBAL DE LA SUCURSAL
      // =========================================================================
      let tenantInfo: any = { nombre_comercial: 'ShearGrid Studio', estado_cuenta: 'ACTIVO' };
      if (tenantId) {
        const tRes = await pool.query('SELECT nombre_comercial, estado_cuenta FROM tenants WHERE id = $1', [tenantId]);
        if (tRes.rows[0]) tenantInfo = tRes.rows[0];
      }

      // Servicios en catálogo
      const serviciosQuery = tenantId
        ? 'SELECT COUNT(*)::int AS total FROM servicios WHERE tenant_id = $1'
        : 'SELECT COUNT(*)::int AS total FROM servicios';
      const serviciosParams = tenantId ? [tenantId] : [];
      const { rows: sRows } = await pool.query(serviciosQuery, serviciosParams);
      const serviciosActivos = sRows[0]?.total || 0;

      // Barberos activos de la sucursal
      const barberosQuery = tenantId
        ? `
          SELECT id, nombre_completo, correo, estado, google_calendar_connected 
          FROM usuarios 
          WHERE tenant_id = $1 
            AND (rol = 'BARBER' OR rol = 'OWNER') 
            AND UPPER(COALESCE(rol::text, '')) <> 'SUPERADMIN' 
            AND estado = 'ACTIVO'
          ORDER BY nombre_completo ASC
        `
        : `
          SELECT id, nombre_completo, correo, estado, google_calendar_connected 
          FROM usuarios 
          WHERE (rol = 'BARBER' OR rol = 'OWNER') 
            AND UPPER(COALESCE(rol::text, '')) <> 'SUPERADMIN' 
            AND estado = 'ACTIVO'
          ORDER BY nombre_completo ASC
        `;
      const barberosParams = tenantId ? [tenantId] : [];
      const { rows: barberosList } = await pool.query(barberosQuery, barberosParams);
      const barberosActivos = barberosList.length;

      // Citas hoy de toda la sucursal (ingresos de todos los barberos)
      const { rows: cHRows } = await pool.query(
        `
          SELECT 
            COUNT(*)::int AS total_hoy,
            COUNT(*) FILTER (WHERE LOWER(c.estado) = 'confirmada')::int AS confirmadas,
            COALESCE(SUM(CASE WHEN UPPER(c.estado) IN ('CONFIRMADA', 'COMPLETADA') THEN s.precio_referencial ELSE 0 END), 0)::numeric AS ingresos_estimados
          FROM citas c
          LEFT JOIN servicios s ON c.servicio_id = s.id
          WHERE ($1::uuid IS NULL OR c.tenant_id = $1::uuid)
            AND c.fecha = (now() AT TIME ZONE 'America/Bogota')::date
            AND COALESCE(c.tipo_evento::text, 'CITA_CLIENTE') = 'CITA_CLIENTE'
        `,
        [tenantId || null]
      );
      const citasHoy = cHRows[0]?.total_hoy || 0;
      const citasConfirmadas = cHRows[0]?.confirmadas || 0;
      const ingresosEstimadosHoy = parseFloat(cHRows[0]?.ingresos_estimados || '0');

      // Próximas citas de hoy de toda la sucursal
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
            AND c.fecha = (now() AT TIME ZONE 'America/Bogota')::date
            AND COALESCE(c.tipo_evento::text, 'CITA_CLIENTE') = 'CITA_CLIENTE'
          ORDER BY c.hora_inicio ASC
          LIMIT 12
        `,
        [tenantId || null]
      );

      // Servicios populares de la sucursal
      const popQuery = tenantId
        ? `SELECT id, nombre, categoria, duracion_minutos, precio_referencial::numeric, popular FROM servicios WHERE tenant_id = $1 ORDER BY popular DESC, duracion_minutos ASC LIMIT 5`
        : `SELECT id, nombre, categoria, duracion_minutos, precio_referencial::numeric, popular FROM servicios ORDER BY popular DESC, duracion_minutos ASC LIMIT 5`;
      const popParams = tenantId ? [tenantId] : [];
      const { rows: serviciosPopulares } = await pool.query(popQuery, popParams);

      res.status(200).json({
        success: true,
        rol: userRole,
        data: {
          kpis: {
            citasHoy,
            citasConfirmadas,
            serviciosActivos,
            barberosActivos,
            ingresosEstimadosHoy,
            estadoCuentaTenant: tenantInfo.estado_cuenta,
            nombreTenant: tenantInfo.nombre_comercial,
          },
          barberosList,
          citasProximas: proximasCitas,
          serviciosPopulares,
        },
      });
    } catch (error) {
      console.error('❌ [DashboardController.getResumen] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar las métricas del dashboard' });
    }
  }
}

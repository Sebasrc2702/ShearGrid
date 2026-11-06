import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { AccionPermiso, JwtUserPayload } from '../types/auth';
import { pool } from '../config/db';

/**
 * Middleware para validar el Bearer JWT e inyectar el usuario autenticado en req.user
 */
export function authenticateToken(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers['authorization'] || req.headers['x-access-token'];

  if (!authHeader || typeof authHeader !== 'string') {
    res.status(401).json({
      success: false,
      message: 'Token de autenticación no proporcionado',
    });
    return;
  }

  const parts = authHeader.split(' ');
  const token = parts.length === 2 && /^Bearer$/i.test(parts[0]) ? parts[1] : authHeader;

  try {
    const payload = verifyToken(token);
    req.user = payload;
    req.tenantId = payload.tenantId;
    next();
  } catch (error: any) {
    res.status(401).json({
      success: false,
      message: 'Token de autenticación inválido o expirado',
    });
    return;
  }
}

/**
 * Middleware para restringir acceso por roles autorizados.
 */
export function requireRole(rolesPermitidos: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado en el sistema',
      });
      return;
    }

    const rolUsuario = req.user.rol.toUpperCase();
    const rolesNormalizados = rolesPermitidos.map((r) => r.toUpperCase());

    if (!rolesNormalizados.includes(rolUsuario)) {
      res.status(403).json({
        success: false,
        message: 'Acceso denegado: rol no autorizado para esta operación',
      });
      return;
    }

    next();
  };
}

/**
 * Middleware para garantizar el aislamiento Multi-Tenant estricto.
 */
export function tenantContext(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: 'Usuario no autenticado',
    });
    return;
  }

  const esSuperAdmin = req.user.rol.toUpperCase() === 'SUPERADMIN';

  if (!esSuperAdmin) {
    const userTenantId = req.user.tenantId;
    if (!userTenantId) {
      res.status(403).json({
        success: false,
        message: 'El usuario autenticado no posee un tenant asignado',
      });
      return;
    }

    // Asegurar req.tenantId siempre vinculado al usuario
    req.tenantId = userTenantId;

    // Detectar si el cliente intenta forzar un tenant_id ajeno en params, query o body
    const paramTenant = req.params?.tenant_id || req.params?.tenantId;
    const queryTenant = req.query?.tenant_id || req.query?.tenantId;
    const bodyTenant = req.body?.tenant_id || req.body?.tenantId;

    const requestedTenant = paramTenant || queryTenant || bodyTenant;

    if (requestedTenant && String(requestedTenant).toLowerCase() !== String(userTenantId).toLowerCase()) {
      res.status(403).json({
        success: false,
        message: 'Violación de aislamiento multi-tenant: no tiene autorización para operar en otra barbería',
      });
      return;
    }
  } else {
    // Si es SUPERADMIN, puede operar globalmente o especificar tenant
    const targetTenant =
      req.params?.tenant_id ||
      req.params?.tenantId ||
      req.query?.tenant_id ||
      req.query?.tenantId ||
      req.body?.tenant_id ||
      req.body?.tenantId ||
      null;

    req.tenantId = targetTenant ? String(targetTenant) : null;
  }

  next();
}

/**
 * Middleware para verificar permisos granulares en el RBAC relacional.
 */
export function requirePermission(codigoModulo: string, accion: AccionPermiso) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Usuario no autenticado' });
      return;
    }

    // SUPERADMIN cuenta con permisos globales por definición
    if (req.user.rol.toUpperCase() === 'SUPERADMIN') {
      next();
      return;
    }

    try {
      const colMap: Record<AccionPermiso, string> = {
        crear: 'puede_crear',
        editar: 'puede_editar',
        consultar: 'puede_consultar',
        eliminar: 'puede_eliminar',
      };

      const columna = colMap[accion];

      const query = `
        SELECT 
          bool_or(COALESCE(rop.${columna}, false)) AS tiene_permiso
        FROM roles_opcion_permisos rop
        INNER JOIN opciones o ON rop.id_opcion = o.id
        INNER JOIN modulos m ON o.id_modulo = m.id
        WHERE rop.id_rol = $1
          AND (m.codigo = $2 OR o.ruta LIKE '%' || $2 || '%')
          AND COALESCE(o.activo, true) = true
          AND COALESCE(m.activo, true) = true;
      `;

      const result = await pool.query(query, [req.user.idRol, codigoModulo]);
      const tienePermiso = Boolean(result.rows[0]?.tiene_permiso);

      if (!tienePermiso) {
        res.status(403).json({
          success: false,
          message: `Permiso insuficiente: no tiene autorización para ${accion} en el módulo ${codigoModulo}`,
        });
        return;
      }

      next();
    } catch (error) {
      console.error('❌ [requirePermission] Error validando permisos:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno validando permisos de acceso',
      });
    }
  };
}

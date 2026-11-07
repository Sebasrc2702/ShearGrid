import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { AccionPermiso } from '../types/auth';
import { pool } from '../config/db';

/**
 * Middleware para validar el Bearer JWT e inyectar el usuario autenticado en req.user.
 * Extrae el tenant_id exclusivamente del JWT firmado y verificado en el servidor,
 * ignorando y neutralizando cualquier intento de inyectar un tenant_id ajeno en body, query o headers.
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

    const esSuperAdmin = payload.rol?.toUpperCase() === 'SUPERADMIN';
    if (!esSuperAdmin) {
      // Extraer el tenant_id estrictamente del JWT verificado
      req.tenantId = payload.tenantId;

      // Ignorar y sobrescribir cualquier intento de inyectar un tenant_id ajeno en headers, body o query
      delete req.headers['x-tenant-id'];
      if (req.body && typeof req.body === 'object') {
        delete req.body.tenant_id;
        delete req.body.tenantId;
      }
      if (req.query && typeof req.query === 'object') {
        delete (req.query as Record<string, unknown>).tenant_id;
        delete (req.query as Record<string, unknown>).tenantId;
      }
    } else {
      req.tenantId = payload.tenantId || null;
    }

    next();
  } catch (_error: any) {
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
 * Para cualquier rol distinto de SUPERADMIN, el tenant_id proviene 100% del JWT verificado,
 * ignorando cualquier valor enviado por el cliente en body, query o headers.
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
    const jwtTenantId = req.user.tenantId;
    if (!jwtTenantId) {
      res.status(403).json({
        success: false,
        message: 'El usuario autenticado no posee un tenant asignado en su token de sesión',
      });
      return;
    }

    // Fijar req.tenantId exclusivamente desde el JWT verificado
    req.tenantId = jwtTenantId;

    // Neutralizar cualquier intento de inyectar un tenant_id ajeno en headers, body, query o params
    delete req.headers['x-tenant-id'];
    if (req.body && typeof req.body === 'object') {
      req.body.tenant_id = jwtTenantId;
      delete req.body.tenantId;
    }
    if (req.query && typeof req.query === 'object') {
      delete (req.query as Record<string, unknown>).tenant_id;
      delete (req.query as Record<string, unknown>).tenantId;
    }
    if (req.params && typeof req.params === 'object') {
      if (req.params.tenant_id) req.params.tenant_id = jwtTenantId;
      if (req.params.tenantId) req.params.tenantId = jwtTenantId;
    }
  } else {
    // Únicamente SUPERADMIN puede especificar un tenant objetivo o consultar globalmente
    const targetTenant =
      req.params?.tenant_id ||
      req.params?.tenantId ||
      req.query?.tenant_id ||
      req.query?.tenantId ||
      req.body?.tenant_id ||
      req.body?.tenantId ||
      (req.headers['x-tenant-id'] as string) ||
      null;

    req.tenantId = targetTenant ? String(targetTenant) : null;
  }

  next();
}

/**
 * Middleware para verificar permisos granulares en el RBAC relacional
 * usando consultas 100% parametrizadas ($1, $2, $3) sin interpolación de strings.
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
      const sql = `
        SELECT 
          bool_or(
            CASE $3
              WHEN 'crear' THEN COALESCE(rop.puede_crear, false)
              WHEN 'editar' THEN COALESCE(rop.puede_editar, false)
              WHEN 'eliminar' THEN COALESCE(rop.puede_eliminar, false)
              ELSE COALESCE(rop.puede_consultar, false)
            END
          ) AS tiene_permiso
        FROM roles_opcion_permisos rop
        INNER JOIN opciones o ON rop.id_opcion = o.id
        INNER JOIN modulos m ON o.id_modulo = m.id
        WHERE rop.id_rol = $1
          AND (m.codigo = $2 OR o.ruta LIKE '%' || $2 || '%')
          AND COALESCE(o.activo, true) = true
          AND COALESCE(m.activo, true) = true;
      `;

      const result = await pool.query(sql, [req.user.idRol, codigoModulo, accion]);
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

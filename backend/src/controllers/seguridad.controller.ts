import { Request, Response } from 'express';
import { pool } from '../config/db';
import { SeguridadModel } from '../models/seguridad.model';
import { invalidateSessionUser } from '../services/sessionUser.service';

const LONGITUD_MINIMA_CONTRASENA = 8;
const ESTADOS_USUARIO = ['ACTIVO', 'INACTIVO'];

function esContrasenaValida(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.trim().length >= LONGITUD_MINIMA_CONTRASENA;
}

export class SeguridadController {
  /**
   * GET /api/v1/seguridad/usuarios
   * Aislamiento Multi-Tenant estricto para listar usuarios/barberos
   */
  static async getUsuarios(req: Request, res: Response): Promise<void> {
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

      const usuarios = await SeguridadModel.getUsuarios(targetTenantId);
      res.status(200).json({
        success: true,
        data: usuarios,
      });
    } catch (error) {
      console.error('❌ [SeguridadController.getUsuarios] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno al consultar los usuarios del sistema',
      });
    }
  }

  /**
   * POST /api/v1/seguridad/usuarios
   * Crear usuario garantizando aislamiento multi-tenant
   */
  static async createUsuario(req: Request, res: Response): Promise<void> {
    try {
      const nombre = req.body.nombre_completo || req.body.nombre;
      const email = req.body.correo || req.body.email;
      const telefono = req.body.telefono !== undefined ? String(req.body.telefono).trim() : undefined;
      const password = req.body.contrasena || req.body.password;
      let id_rol: number | undefined = undefined;
      if (req.body.id_rol !== undefined && req.body.id_rol !== null && String(req.body.id_rol).trim() !== '') {
        const parsed = Number(req.body.id_rol);
        if (!Number.isInteger(parsed)) {
          res.status(400).json({ success: false, message: 'id_rol debe ser un valor numérico entero válido' });
          return;
        }
        id_rol = parsed;
      }
      let rol = req.body.rol;
      let tenant_id = req.body.tenant_id;
      const estado = req.body.estado || 'ACTIVO';

      if (!nombre || !email || !password) {
        res.status(400).json({ success: false, message: 'Nombre completo, correo y contraseña son obligatorios' });
        return;
      }

      if (!esContrasenaValida(password)) {
        res.status(400).json({
          success: false,
          message: `La contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres.`,
        });
        return;
      }

      // Bloquear asignación del rol SUPERADMIN desde interfaces de usuario
      if (id_rol === 1 || String(rol || '').toUpperCase() === 'SUPERADMIN') {
        id_rol = 3;
        rol = 'BARBER';
      }

      // REGLA MULTI-TENANT: Si el creador no es SUPERADMIN, forzar obligatoriamente el tenant_id de su sesión.
      // Si el creador ES SUPERADMIN, el campo tenant_id es opcional: puede asignarse a una barbería o quedar null (barbero independiente / owner sin barbería).
      if (req.user?.rol?.toUpperCase() !== 'SUPERADMIN') {
        const creatorTenant = req.user?.tenantId || req.tenantId;
        if (!creatorTenant) {
          res.status(403).json({
            success: false,
            message: 'Acceso denegado: El usuario creador no tiene una barbería (tenant) asociada.',
          });
          return;
        }
        tenant_id = creatorTenant;
      } else {
        tenant_id = tenant_id ? String(tenant_id).trim() || null : null;
      }

      const existing = await SeguridadModel.getUsuarioByEmail(email);
      if (existing) {
        // Si el usuario existía previamente pero fue desvinculado de forma segura (sin tenant e inactivo), permitir revincularlo
        const esDesvinculado =
          !existing.tenant_id &&
          String(existing.estado || '').toUpperCase() === 'INACTIVO' &&
          String(existing.rol || existing.rol_nombre || '').toUpperCase() !== 'SUPERADMIN' &&
          Number(existing.id_rol) !== 1;

        if (esDesvinculado && tenant_id) {
          const revinculado = await SeguridadModel.updateUsuario(
            existing.id,
            {
              nombre,
              email,
              telefono: telefono !== undefined ? telefono : existing.telefono,
              password,
              id_rol: id_rol || (rol === 'OWNER' ? 2 : 3),
              estado: 'ACTIVO',
              new_tenant_id: tenant_id,
            },
            null
          );
          invalidateSessionUser(existing.id);
          res.status(201).json({
            success: true,
            message: 'Personal revinculado y activado exitosamente en la barbería',
            data: revinculado,
          });
          return;
        }

        res.status(409).json({ success: false, message: 'Ya existe un usuario registrado con este correo electrónico' });
        return;
      }

      const { tipo_comision, porcentaje_barbero, porcentaje_negocio, alquiler_silla_fijo } = req.body;

      const nuevo = await SeguridadModel.createUsuario({
        nombre,
        email,
        telefono,
        password,
        id_rol,
        rol,
        tenant_id,
        estado,
        tipo_comision,
        porcentaje_barbero,
        porcentaje_negocio,
        alquiler_silla_fijo,
      });

      res.status(201).json({
        success: true,
        message: 'Personal registrado exitosamente en la plataforma',
        data: nuevo,
      });
    } catch (error) {
      console.error('❌ [SeguridadController.createUsuario] Error:', error);
      res.status(500).json({ success: false, message: 'Error al crear el usuario' });
    }
  }

  /**
   * PUT /api/v1/seguridad/usuarios/:id
   * Actualizar usuario
   */
  static async updateUsuario(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      if (!id || id.trim().length === 0) {
        res.status(400).json({ success: false, message: 'ID de usuario inválido' });
        return;
      }

      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';
      const targetTenantId = esSuperAdmin ? null : (req.user?.tenantId || req.tenantId || null);

      if (!esSuperAdmin && !targetTenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const nombre = req.body.nombre || req.body.nombre_completo;
      const email = req.body.email || req.body.correo;
      const telefono = req.body.telefono !== undefined ? String(req.body.telefono).trim() : undefined;
      const password = req.body.password || req.body.contrasena;
      const { id_rol, estado, tenant_id, tipo_comision, porcentaje_barbero, porcentaje_negocio, alquiler_silla_fijo } = req.body;
      let rolNumerico: number | undefined = undefined;
      if (id_rol !== undefined && id_rol !== null && String(id_rol).trim() !== '') {
        const parsed = Number(id_rol);
        if (!Number.isInteger(parsed)) {
          res.status(400).json({ success: false, message: 'id_rol debe ser un valor numérico entero válido' });
          return;
        }
        rolNumerico = parsed;
      }

      // Impedir escalamiento de privilegios a SUPERADMIN si quien edita no es SUPERADMIN
      if (!esSuperAdmin && rolNumerico === 1) {
        res.status(403).json({
          success: false,
          message: 'No tiene autorización para asignar el rol global SUPERADMIN.',
        });
        return;
      }

      const cambiaContrasena = typeof password === 'string' && password.trim().length > 0;
      if (cambiaContrasena && !esContrasenaValida(password)) {
        res.status(400).json({
          success: false,
          message: `La contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres.`,
        });
        return;
      }

      const estadoNuevo = typeof estado === 'string' ? estado.trim().toUpperCase() : undefined;
      if (estadoNuevo !== undefined && !ESTADOS_USUARIO.includes(estadoNuevo)) {
        res.status(400).json({ success: false, message: 'El estado debe ser ACTIVO o INACTIVO.' });
        return;
      }
      if (estadoNuevo && estadoNuevo !== 'ACTIVO' && id === String(req.user?.sub)) {
        res.status(400).json({ success: false, message: 'No puedes desactivar tu propia cuenta.' });
        return;
      }

      const actualizado = await SeguridadModel.updateUsuario(
        id,
        {
          nombre,
          email,
          ...(telefono !== undefined ? { telefono } : {}),
          password,
          id_rol: rolNumerico,
          estado: estadoNuevo,
          ...(esSuperAdmin && tenant_id !== undefined ? { new_tenant_id: tenant_id } : {}),
          ...(tipo_comision !== undefined ? { tipo_comision } : {}),
          ...(porcentaje_barbero !== undefined ? { porcentaje_barbero: Number(porcentaje_barbero) } : {}),
          ...(porcentaje_negocio !== undefined ? { porcentaje_negocio: Number(porcentaje_negocio) } : {}),
          ...(alquiler_silla_fijo !== undefined ? { alquiler_silla_fijo: Number(alquiler_silla_fijo) } : {}),
        },
        targetTenantId
      );

      if (!actualizado) {
        res.status(404).json({ success: false, message: 'Usuario no encontrado o no pertenece a su barbería' });
        return;
      }

      // El cambio de rol, estado o contraseña debe aplicar de inmediato a las sesiones abiertas
      invalidateSessionUser(id);

      res.status(200).json({
        success: true,
        message: 'Usuario actualizado exitosamente',
        data: actualizado,
      });
    } catch (error) {
      console.error('❌ [SeguridadController.updateUsuario] Error:', error);
      res.status(500).json({ success: false, message: 'Error al actualizar el usuario' });
    }
  }

  /**
   * PATCH /api/v1/seguridad/usuarios/:id/estado
   * Activa o desactiva un usuario. Al desactivarlo pierde el acceso aunque tenga la sesión abierta.
   */
  static async updateUsuarioEstado(req: Request, res: Response): Promise<void> {
    try {
      const id = String(req.params.id || '').trim();
      const estado = String(req.body?.estado || '').trim().toUpperCase();

      if (!id) {
        res.status(400).json({ success: false, message: 'ID de usuario inválido' });
        return;
      }
      if (!ESTADOS_USUARIO.includes(estado)) {
        res.status(400).json({ success: false, message: 'El estado debe ser ACTIVO o INACTIVO.' });
        return;
      }
      if (estado !== 'ACTIVO' && id === String(req.user?.sub)) {
        res.status(400).json({ success: false, message: 'No puedes desactivar tu propia cuenta.' });
        return;
      }

      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';
      const targetTenantId = esSuperAdmin ? null : (req.user?.tenantId || req.tenantId || null);

      if (!esSuperAdmin && !targetTenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const actualizado = await SeguridadModel.updateUsuario(id, { estado }, targetTenantId);
      if (!actualizado) {
        res.status(404).json({ success: false, message: 'Usuario no encontrado o no pertenece a su barbería' });
        return;
      }

      invalidateSessionUser(id);

      res.status(200).json({
        success: true,
        message: `Usuario ${estado === 'ACTIVO' ? 'activado' : 'desactivado'} exitosamente`,
        data: actualizado,
      });
    } catch (error) {
      console.error('❌ [SeguridadController.updateUsuarioEstado] Error:', error);
      res.status(500).json({ success: false, message: 'Error al cambiar el estado del usuario' });
    }
  }

  /**
   * DELETE /api/v1/seguridad/usuarios/:id
   * Eliminar usuario respetando aislamiento multi-tenant
   */
  static async deleteUsuario(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      if (!id || id.trim().length === 0) {
        res.status(400).json({ success: false, message: 'ID de usuario inválido' });
        return;
      }

      if (id === String(req.user?.sub)) {
        res.status(400).json({ success: false, message: 'No puedes eliminar tu propia cuenta.' });
        return;
      }

      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';
      const targetTenantId = esSuperAdmin ? null : (req.user?.tenantId || req.tenantId || null);

      if (!esSuperAdmin && !targetTenantId) {
        res.status(403).json({
          success: false,
          message: 'Aislamiento Multi-Tenant: El usuario no cuenta con una barbería asignada.',
        });
        return;
      }

      const deleted = await SeguridadModel.deleteUsuario(id, targetTenantId);
      if (!deleted) {
        res.status(404).json({ success: false, message: 'Usuario no encontrado o no pertenece a su barbería' });
        return;
      }

      invalidateSessionUser(id);

      res.status(200).json({
        success: true,
        message: 'Personal desvinculado de la barbería de forma segura. El historial de citas pasadas se conserva intacto.',
      });
    } catch (error) {
      console.error('❌ [SeguridadController.deleteUsuario] Error:', error);
      res.status(500).json({ success: false, message: 'Error al eliminar el usuario' });
    }
  }

  /**
   * GET /api/v1/seguridad/roles
   */
  static async getRoles(_req: Request, res: Response): Promise<void> {
    try {
      const roles = await SeguridadModel.getRoles();
      res.status(200).json({ success: true, data: roles });
    } catch (error) {
      console.error('❌ [SeguridadController.getRoles] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar roles' });
    }
  }

  /**
   * POST /api/v1/seguridad/roles
   * Crea un nuevo rol y opcionalmente clona permisos
   */
  static async createRol(req: Request, res: Response): Promise<void> {
    try {
      const { nombre, descripcion, clonar_id_rol } = req.body;
      if (!nombre || !nombre.trim()) {
        res.status(400).json({ success: false, message: 'El nombre del rol es obligatorio' });
        return;
      }

      let clonarRolNum: number | undefined = undefined;
      if (clonar_id_rol !== undefined && clonar_id_rol !== null && String(clonar_id_rol).trim() !== '') {
        const parsed = Number(clonar_id_rol);
        if (!Number.isInteger(parsed)) {
          res.status(400).json({ success: false, message: 'clonar_id_rol debe ser un valor numérico entero válido' });
          return;
        }
        clonarRolNum = parsed;
      }

      const nuevoRol = await SeguridadModel.createRol({
        nombre,
        descripcion,
        clonar_id_rol: clonarRolNum,
      });

      res.status(201).json({
        success: true,
        message: 'Rol creado exitosamente',
        data: nuevoRol,
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.createRol] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al crear el rol' });
    }
  }

  /**
   * GET /api/v1/seguridad/permisos
   */
  static async getPermisos(_req: Request, res: Response): Promise<void> {
    try {
      const permisos = await SeguridadModel.getPermisos();
      res.status(200).json({
        success: true,
        data: permisos,
      });
    } catch (error) {
      console.error('❌ [SeguridadController.getPermisos] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno al consultar la matriz de roles y permisos',
      });
    }
  }

  /**
   * PUT /api/v1/seguridad/permisos
   * Actualizar permisos de un rol sobre una opción
   */
  static async updatePermiso(req: Request, res: Response): Promise<void> {
    try {
      const { id_rol, id_opcion, puede_consultar, puede_crear, puede_editar, puede_eliminar } = req.body;
      const rolNum = Number(id_rol);
      const opcionNum = Number(id_opcion);
      if (!id_rol || !id_opcion || !Number.isInteger(rolNum) || !Number.isInteger(opcionNum)) {
        res.status(400).json({
          success: false,
          message: 'id_rol e id_opcion son obligatorios y deben ser valores numéricos enteros válidos',
        });
        return;
      }

      await SeguridadModel.updatePermiso(rolNum, opcionNum, {
        puede_consultar,
        puede_crear,
        puede_editar,
        puede_eliminar,
      });

      res.status(200).json({
        success: true,
        message: 'Permiso actualizado exitosamente',
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.updatePermiso] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al actualizar permiso' });
    }
  }

  /**
   * PUT /api/v1/seguridad/roles/:id_rol/opciones/:id_opcion/permisos
   */
  static async updatePermisoPorParams(req: Request, res: Response): Promise<void> {
    try {
      const id_rol = parseInt(req.params.id_rol, 10);
      const id_opcion = parseInt(req.params.id_opcion, 10);
      const { puede_consultar, puede_crear, puede_editar, puede_eliminar } = req.body;

      if (isNaN(id_rol) || isNaN(id_opcion)) {
        res.status(400).json({
          success: false,
          message: 'id_rol e id_opcion deben ser valores numéricos enteros válidos',
        });
        return;
      }

      await SeguridadModel.updatePermiso(id_rol, id_opcion, {
        puede_consultar,
        puede_crear,
        puede_editar,
        puede_eliminar
      });

      res.status(200).json({
        success: true,
        message: 'Permiso actualizado exitosamente',
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.updatePermisoPorParams] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al actualizar permiso' });
    }
  }

  /**
   * PUT /api/v1/seguridad/roles/:id_rol/opciones/:id_opcion/asignacion
   * Asigna o quita una opción completa para un rol (roles_opcion), separado de los permisos CRUD.
   */
  static async updateOpcionAsignacion(req: Request, res: Response): Promise<void> {
    try {
      const id_rol = parseInt(req.params.id_rol, 10);
      const id_opcion = parseInt(req.params.id_opcion, 10);
      const { asignado } = req.body;

      if (isNaN(id_rol) || isNaN(id_opcion) || typeof asignado !== 'boolean') {
        res.status(400).json({
          success: false,
          message: 'id_rol e id_opcion deben ser valores numéricos enteros válidos y "asignado" un booleano',
        });
        return;
      }

      await SeguridadModel.setOpcionAsignacion(id_rol, id_opcion, asignado);

      res.status(200).json({
        success: true,
        message: asignado
          ? 'Opción asignada al rol exitosamente'
          : 'Opción quitada del rol exitosamente',
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.updateOpcionAsignacion] Error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Error al actualizar la asignación de la opción para el rol',
      });
    }
  }

  /**
   * PUT /api/v1/seguridad/roles/:id_rol/modulos/:id_modulo/asignacion
   * Asigna o quita un módulo completo (y todas sus opciones) para un rol (roles_modulos y roles_opcion).
   */
  static async updateModuloAsignacion(req: Request, res: Response): Promise<void> {
    try {
      const id_rol = parseInt(req.params.id_rol, 10);
      const id_modulo = parseInt(req.params.id_modulo, 10);
      const { asignado } = req.body;

      if (isNaN(id_rol) || isNaN(id_modulo) || typeof asignado !== 'boolean') {
        res.status(400).json({
          success: false,
          message: 'id_rol e id_modulo deben ser valores numéricos enteros válidos y "asignado" un booleano',
        });
        return;
      }

      await SeguridadModel.setModuloAsignacion(id_rol, id_modulo, asignado);

      res.status(200).json({
        success: true,
        message: asignado
          ? 'Módulo completo asignado al rol exitosamente'
          : 'Módulo completo quitado del rol exitosamente',
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.updateModuloAsignacion] Error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Error al actualizar la asignación del módulo para el rol',
      });
    }
  }

  /**
   * PUT /api/v1/seguridad/roles/:id_rol/asignaciones
   * Guarda en bloque la selección de módulos y opciones habilitadas para un rol.
   */
  static async updateRolAsignacionesBulk(req: Request, res: Response): Promise<void> {
    try {
      const id_rol = parseInt(req.params.id_rol, 10);
      const { opciones_ids } = req.body;

      if (isNaN(id_rol) || !Array.isArray(opciones_ids)) {
        res.status(400).json({
          success: false,
          message: 'id_rol debe ser un valor numérico entero válido y "opciones_ids" un arreglo de números',
        });
        return;
      }

      await SeguridadModel.setRolAsignacionesBulk(id_rol, opciones_ids);

      res.status(200).json({
        success: true,
        message: 'Módulos y opciones del rol actualizados exitosamente',
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.updateRolAsignacionesBulk] Error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Error al guardar los módulos y opciones del rol',
      });
    }
  }

  /**
   * GET /api/v1/seguridad/opciones
   * Lista todas las opciones del sistema para el Superadmin
   */
  static async getOpciones(_req: Request, res: Response): Promise<void> {
    try {
      const opciones = await SeguridadModel.getOpciones();
      res.status(200).json({ success: true, data: opciones });
    } catch (error) {
      console.error('❌ [SeguridadController.getOpciones] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar opciones del sistema' });
    }
  }

  /**
   * PUT /api/v1/seguridad/opciones/:id/toggle
   * Habilitar o deshabilitar una opción del sistema
   */
  static async toggleOpcion(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const { activo } = req.body;
      if (isNaN(id) || typeof activo !== 'boolean') {
        res.status(400).json({ success: false, message: 'ID válido y valor booleano "activo" son requeridos' });
        return;
      }

      const updated = await SeguridadModel.toggleOpcion(id, activo);
      if (!updated) {
        res.status(404).json({ success: false, message: 'Opción no encontrada' });
        return;
      }

      res.status(200).json({
        success: true,
        message: `Opción ${activo ? 'habilitada' : 'deshabilitada'} exitosamente`,
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.toggleOpcion] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al cambiar estado de opción' });
    }
  }

  /**
   * POST /api/v1/seguridad/opciones
   * Registra una nueva opción en el sistema
   */
  static async createOpcion(req: Request, res: Response): Promise<void> {
    try {
      const { id_modulo, nombre, ruta, activo } = req.body;
      if (!id_modulo || !nombre || !ruta) {
        res.status(400).json({ success: false, message: 'id_modulo, nombre y ruta son requeridos' });
        return;
      }

      const nuevaOpcion = await SeguridadModel.createOpcion({
        id_modulo: parseInt(id_modulo, 10),
        nombre,
        ruta,
        activo: activo !== false,
      });

      res.status(201).json({
        success: true,
        message: 'Opción del sistema creada exitosamente',
        data: nuevaOpcion,
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.createOpcion] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al crear la opción' });
    }
  }

  /**
   * GET /api/v1/seguridad/modulos
   * Lista los módulos registrados para parametrización
   */
  static async getModulos(_req: Request, res: Response): Promise<void> {
    try {
      const modulos = await SeguridadModel.getModulosBase();
      res.status(200).json({ success: true, data: modulos });
    } catch (error: any) {
      console.error('❌ [SeguridadController.getModulos] Error:', error);
      res.status(500).json({ success: false, message: 'Error al consultar módulos base' });
    }
  }

  /**
   * POST /api/v1/seguridad/modulos
   * Registra un nuevo módulo en el sistema
   */
  static async createModulo(req: Request, res: Response): Promise<void> {
    try {
      const { nombre, codigo, orden, activo } = req.body;
      if (!nombre || !codigo) {
        res.status(400).json({ success: false, message: 'Nombre y código del módulo son requeridos' });
        return;
      }

      const nuevoModulo = await SeguridadModel.createModulo({
        nombre,
        codigo,
        orden: orden ? parseInt(orden, 10) : undefined,
        activo: activo !== false,
      });

      res.status(201).json({
        success: true,
        message: 'Módulo registrado exitosamente',
        data: nuevoModulo,
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.createModulo] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al registrar el módulo' });
    }
  }

  /**
   * PUT /api/v1/seguridad/roles/:id
   * Edita un rol existente
   */
  static async updateRol(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        res.status(400).json({ success: false, message: 'ID de rol inválido' });
        return;
      }

      const { nombre, descripcion, estado } = req.body;
      const actualizado = await SeguridadModel.updateRol(id, { nombre, descripcion, estado });
      if (!actualizado) {
        res.status(404).json({ success: false, message: 'Rol no encontrado o protegido' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Rol actualizado exitosamente',
        data: actualizado,
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.updateRol] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al actualizar el rol' });
    }
  }

  /**
   * PUT /api/v1/seguridad/modulos/:id
   * Edita un módulo existente del sistema
   */
  static async updateModulo(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        res.status(400).json({ success: false, message: 'ID de módulo inválido' });
        return;
      }

      const { nombre, codigo, orden, activo } = req.body;
      const actualizado = await SeguridadModel.updateModulo(id, {
        nombre,
        codigo,
        orden: orden !== undefined ? parseInt(orden, 10) : undefined,
        activo,
      });

      if (!actualizado) {
        res.status(404).json({ success: false, message: 'Módulo no encontrado' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Módulo actualizado exitosamente',
        data: actualizado,
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.updateModulo] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al actualizar el módulo' });
    }
  }

  /**
   * PUT /api/v1/seguridad/opciones/:id
   * Edita una opción existente del sistema
   */
  static async updateOpcion(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        res.status(400).json({ success: false, message: 'ID de opción inválido' });
        return;
      }

      const { id_modulo, nombre, ruta, activo } = req.body;
      const actualizado = await SeguridadModel.updateOpcion(id, {
        id_modulo: id_modulo !== undefined ? parseInt(id_modulo, 10) : undefined,
        nombre,
        ruta,
        activo,
      });

      if (!actualizado) {
        res.status(404).json({ success: false, message: 'Opción no encontrada' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Opción actualizada exitosamente',
        data: actualizado,
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.updateOpcion] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al actualizar la opción' });
    }
  }
}

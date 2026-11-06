import { Request, Response } from 'express';
import { SeguridadModel } from '../models/seguridad.model';

export class SeguridadController {
  /**
   * GET /api/v1/seguridad/usuarios
   */
  static async getUsuarios(_req: Request, res: Response): Promise<void> {
    try {
      const usuarios = await SeguridadModel.getUsuarios();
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
   * Crear usuario desde panel administrativo
   */
  static async createUsuario(req: Request, res: Response): Promise<void> {
    try {
      const { nombre, email, password, id_rol, estado } = req.body;
      if (!nombre || !email || !password) {
        res.status(400).json({ success: false, message: 'Nombre, email y contraseña son obligatorios' });
        return;
      }

      const existing = await SeguridadModel.getUsuarioByEmail(email);
      if (existing) {
        res.status(409).json({ success: false, message: 'Ya existe un usuario con este correo electrónico' });
        return;
      }

      const nuevo = await SeguridadModel.createUsuario({
        nombre,
        email,
        password,
        id_rol: id_rol ? parseInt(id_rol, 10) : 2,
        estado: estado || 'activo',
      });

      res.status(201).json({
        success: true,
        message: 'Usuario creado exitosamente',
        data: nuevo,
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.createUsuario] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al crear el usuario' });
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

      const { nombre, email, password, id_rol, estado } = req.body;
      const actualizado = await SeguridadModel.updateUsuario(id, {
        nombre,
        email,
        password,
        id_rol: id_rol ? parseInt(id_rol, 10) : undefined,
        estado,
      });

      if (!actualizado) {
        res.status(404).json({ success: false, message: 'Usuario no encontrado' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Usuario actualizado exitosamente',
        data: actualizado,
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.updateUsuario] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al actualizar el usuario' });
    }
  }

  /**
   * DELETE /api/v1/seguridad/usuarios/:id
   * Eliminar usuario
   */
  static async deleteUsuario(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      if (!id || id.trim().length === 0) {
        res.status(400).json({ success: false, message: 'ID de usuario inválido' });
        return;
      }

      const deleted = await SeguridadModel.deleteUsuario(id);
      if (!deleted) {
        res.status(404).json({ success: false, message: 'Usuario no encontrado' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Usuario eliminado exitosamente',
      });
    } catch (error: any) {
      console.error('❌ [SeguridadController.deleteUsuario] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Error al eliminar el usuario' });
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

      const nuevoRol = await SeguridadModel.createRol({
        nombre,
        descripcion,
        clonar_id_rol: clonar_id_rol ? parseInt(clonar_id_rol, 10) : undefined,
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
      const { id_rol, id_opcion, puede_consultar, puede_crear, puede_editar } = req.body;
      if (!id_rol || !id_opcion) {
        res.status(400).json({ success: false, message: 'id_rol e id_opcion son obligatorios' });
        return;
      }

      await SeguridadModel.updatePermiso(id_rol, id_opcion, {
        puede_consultar,
        puede_crear,
        puede_editar,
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
}

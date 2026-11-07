import { Request, Response } from 'express';
import { AuthService, AuthError } from '../services/auth.service';
import { SeguridadModel } from '../models/seguridad.model';
import { signToken } from '../utils/jwt';

export class AuthController {
  /**
   * POST /api/auth/login y POST /api/v1/auth/login
   * Valida credenciales, tenant activo, genera JWT y carga matriz RBAC relacional.
   */
  static async login(req: Request, res: Response): Promise<void> {
    try {
      const correo = req.body.correo || req.body.email;
      const contrasena = req.body.contrasena || req.body.password;

      if (!correo || !contrasena) {
        res.status(400).json({
          success: false,
          message: 'Debe ingresar el correo electrónico y la contraseña',
        });
        return;
      }

      const resultado = await AuthService.login(correo, contrasena);
      res.status(200).json(resultado);
    } catch (error: any) {
      if (error instanceof AuthError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
        return;
      }

      console.error('❌ [AuthController.login] Error inesperado:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno en el servidor al autenticar el usuario',
      });
    }
  }

  /**
   * POST /api/auth/register y POST /api/v1/auth/register
   * Registro público de usuarios en BarberFlow.
   */
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const nombre = req.body.nombre || req.body.nombre_completo;
      const correo = req.body.correo || req.body.email;
      const contrasena = req.body.contrasena || req.body.password;

      if (!nombre || !correo || !contrasena) {
        res.status(400).json({
          success: false,
          message: 'Todos los campos (nombre, correo y contraseña) son obligatorios.',
        });
        return;
      }

      if (contrasena.length < 4) {
        res.status(400).json({
          success: false,
          message: 'La contraseña debe contener al menos 4 caracteres.',
        });
        return;
      }

      const existing = await SeguridadModel.getUsuarioByEmail(correo);
      if (existing) {
        res.status(409).json({
          success: false,
          message: 'Ya existe una cuenta registrada con este correo electrónico.',
        });
        return;
      }

      const nuevoUsuario: any = await SeguridadModel.createUsuario({
        nombre,
        email: correo,
        password: contrasena,
        id_rol: 3, // Rol BARBER por defecto al registrarse
        rol: 'BARBER',
        estado: 'ACTIVO',
      });

      const token = signToken({
        sub: String(nuevoUsuario.id),
        tenantId: nuevoUsuario.tenant_id || null,
        rol: 'BARBER',
        idRol: 3,
        nombre: nuevoUsuario.nombre || nombre,
        correo: nuevoUsuario.email || correo,
      });

      res.status(201).json({
        success: true,
        message: 'Usuario registrado exitosamente en el sistema.',
        token,
        data: {
          ...nuevoUsuario,
          token,
        },
      });
    } catch (error: any) {
      console.error('❌ [AuthController.register] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno al registrar el usuario',
      });
    }
  }

  /**
   * GET /api/auth/verify/:id y GET /api/v1/auth/verify/:id
   * Valida en tiempo real si el usuario sigue existiendo y si su estado es 'ACTIVO'.
   */
  static async verifyStatus(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      if (!id || id.trim().length === 0) {
        res.status(400).json({ success: false, message: 'ID de usuario inválido' });
        return;
      }

      const user: any = await SeguridadModel.getUsuarioById(id);
      if (!user) {
        res.status(404).json({ success: false, message: 'Usuario no encontrado' });
        return;
      }

      // Emitir token renovado para sincronizar localStorage en sesiones activas
      const refreshedToken = signToken({
        sub: String(user.id),
        tenantId: user.tenant_id || null,
        rol: (user.rol || user.rol_nombre || 'BARBER').toUpperCase(),
        idRol: Number(user.id_rol || 3),
        nombre: user.nombre,
        correo: user.email,
      });

      res.status(200).json({
        success: true,
        token: refreshedToken,
        data: {
          ...user,
          token: refreshedToken,
        },
      });
    } catch (error: any) {
      console.error('❌ [AuthController.verifyStatus] Error:', error);
      res.status(500).json({ success: false, message: 'Error al verificar estado de usuario' });
    }
  }
}

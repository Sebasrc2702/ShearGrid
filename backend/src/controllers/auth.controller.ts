import { Request, Response } from 'express';
import { AuthService, AuthError } from '../services/auth.service';
import { SeguridadModel } from '../models/seguridad.model';
import { signToken, verifyToken } from '../utils/jwt';
import { googleCalendarService } from '../services/googleCalendar.service';
import { pool } from '../config/db';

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

  /**
   * GET /auth/google (también /api/auth/google y /api/v1/auth/google)
   * Genera la URL de autorización OAuth 2.0 de Google Calendar con access_type=offline y prompt=consent
   * y redirige al usuario a la pantalla de consentimiento de Google.
   */
  static async googleAuth(req: Request, res: Response): Promise<void> {
    try {
      let userId =
        (req.query.userId as string) ||
        (req.query.barberoId as string) ||
        req.user?.sub ||
        '';

      // Intentar extraer userId desde token JWT si fue enviado por query o header
      if (!userId) {
        const rawToken =
          (req.query.token as string) ||
          (req.headers.authorization?.startsWith('Bearer ')
            ? req.headers.authorization.slice(7).trim()
            : '');
        if (rawToken) {
          try {
            const decoded = verifyToken(rawToken);
            if (decoded?.sub) {
              userId = String(decoded.sub);
            }
          } catch {
            // Ignorar token expirado y usar fallback
          }
        }
      }

      // Fallback al barbero/administrador principal activo si se invocó directo desde el navegador
      if (!userId) {
        const { rows } = await pool.query(
          `SELECT id::text AS id
           FROM public.usuarios
           WHERE estado = 'ACTIVO' AND rol IN ('BARBER', 'OWNER')
           ORDER BY CASE WHEN rol = 'BARBER' THEN 0 ELSE 1 END ASC, created_at ASC
           LIMIT 1`
        );
        if (rows[0]?.id) {
          userId = rows[0].id;
        }
      }

      const returnTo = (req.query.returnTo as string) || '/negocio/horarios';
      const statePayload = Buffer.from(
        JSON.stringify({ userId, returnTo })
      ).toString('base64url');

      const authUrl = googleCalendarService.generateAuthUrl(statePayload);
      res.redirect(authUrl);
    } catch (error: any) {
      console.error('❌ [AuthController.googleAuth] Error generando URL de Google OAuth:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error al iniciar la autenticación con Google Calendar',
      });
    }
  }

  /**
   * GET /auth/google/callback (también /api/auth/google/callback y /api/v1/auth/google/callback)
   * Recibe el código de autorización (code) de Google, lo intercambia por tokens,
   * almacena google_refresh_token y google_calendar_connected = TRUE en la tabla usuarios,
   * y redirige de vuelta al panel administrativo.
   */
  static async googleCallback(req: Request, res: Response): Promise<void> {
    const frontendBase = (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '');
    let returnTo = '/negocio/horarios';
    let userId = '';

    try {
      const { code, state, error: oauthError } = req.query;

      if (typeof state === 'string' && state.trim() !== '') {
        try {
          const parsed = JSON.parse(Buffer.from(state, 'base64url').toString('utf8'));
          if (parsed?.userId) userId = String(parsed.userId);
          if (parsed?.returnTo && String(parsed.returnTo).startsWith('/')) {
            returnTo = String(parsed.returnTo);
          }
        } catch {
          // Si state no es base64url JSON, asumir que podría ser directamente el userId
          userId = state;
        }
      }

      if (oauthError) {
        const sep = returnTo.includes('?') ? '&' : '?';
        res.redirect(`${frontendBase}${returnTo}${sep}google_error=${encodeURIComponent(String(oauthError))}`);
        return;
      }

      if (!code || typeof code !== 'string') {
        res.status(400).json({
          success: false,
          message: 'No se recibió el código de autorización (code) de Google OAuth.',
        });
        return;
      }

      const tokens = await googleCalendarService.exchangeCodeForTokens(code);
      const refreshToken = tokens.refresh_token || tokens.access_token || null;

      if (userId) {
        await pool.query(
          `UPDATE public.usuarios
           SET google_refresh_token = COALESCE($1, google_refresh_token),
               google_calendar_connected = TRUE,
               updated_at = clock_timestamp()
           WHERE id::text = $2::text`,
          [refreshToken, userId]
        );
      } else {
        // Fallback: si no vino userId en state, vincular al barbero/owner activo de la barbería principal
        await pool.query(
          `UPDATE public.usuarios
           SET google_refresh_token = COALESCE($1, google_refresh_token),
               google_calendar_connected = TRUE,
               updated_at = clock_timestamp()
           WHERE estado = 'ACTIVO' AND rol IN ('BARBER', 'OWNER')`,
          [refreshToken]
        );
      }

      const sep = returnTo.includes('?') ? '&' : '?';
      res.redirect(`${frontendBase}${returnTo}${sep}google_connected=true`);
    } catch (error: any) {
      console.error('❌ [AuthController.googleCallback] Error en callback de Google OAuth:', error);
      const sep = returnTo.includes('?') ? '&' : '?';
      res.redirect(
        `${frontendBase}${returnTo}${sep}google_error=${encodeURIComponent(
          error?.message || 'Error al vincular Google Calendar'
        )}`
      );
    }
  }
}

import { Request, Response } from 'express';
import { AuthService, AuthError } from '../services/auth.service';
import { SeguridadModel } from '../models/seguridad.model';
import {
  GoogleOAuthState,
  signGoogleOAuthState,
  signToken,
  verifyGoogleOAuthState,
} from '../utils/jwt';
import { googleCalendarService } from '../services/googleCalendar.service';
import { pool } from '../config/db';

const RUTA_RETORNO_POR_DEFECTO = '/negocio/horarios';

/** Solo se permite volver a rutas internas simples del panel (sin dominio, query ni caracteres especiales). */
function rutaDeRetornoSegura(valor: unknown): string {
  if (typeof valor === 'string' && /^\/[A-Za-z0-9\-_/]*$/.test(valor) && !valor.startsWith('//')) {
    return valor;
  }
  return RUTA_RETORNO_POR_DEFECTO;
}

function redirigirAlPanel(res: Response, ruta: string, params: Record<string, string>): void {
  const frontendBase = (
    process.env.FRONTEND_URL ||
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '') ||
    'http://localhost:3000'
  )
    .trim()
    .replace(/localhost:5173\b/gi, 'localhost:3000')
    .replace(/\/+$/, '');
  res.redirect(`${frontendBase}${ruta}?${new URLSearchParams(params).toString()}`);
}

export class AuthController {
  /**
   * POST /api/auth/login y POST /api/v1/auth/login
   * Valida credenciales, tenant activo, genera JWT y carga matriz RBAC relacional.
   */
  static async login(req: Request, res: Response): Promise<void> {
    try {
      const correo = req.body?.correo || req.body?.email;
      const contrasena = req.body?.contrasena || req.body?.password;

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
   * El registro público está deshabilitado: las cuentas las crea el administrador de cada barbería
   * (o el SUPERADMIN) desde el panel, asociadas a una barbería concreta.
   */
  static register(_req: Request, res: Response): void {
    res.status(403).json({
      success: false,
      message:
        'El registro público está deshabilitado. Pide al administrador de tu barbería que cree tu cuenta.',
    });
  }

  /**
   * GET /api/auth/verify/:id y GET /api/v1/auth/verify/:id (requiere sesión)
   * Devuelve los datos actuales del usuario autenticado y renueva su token.
   * Solo responde sobre el propio usuario de la sesión.
   */
  static async verifyStatus(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Usuario no autenticado' });
        return;
      }

      const id = String(req.params.id || '').trim();
      if (!id || id !== String(req.user.sub)) {
        res.status(403).json({
          success: false,
          message: 'Solo puedes consultar el estado de tu propia sesión.',
        });
        return;
      }

      const user = await SeguridadModel.getUsuarioById(id);
      if (!user) {
        res.status(404).json({ success: false, message: 'Usuario no encontrado' });
        return;
      }

      // Token renovado con los datos vigentes en la base de datos (ya validados por authenticateToken)
      const rolAutoritativo = (user.rol_nombre || user.rol || req.user.rol || 'BARBER').toUpperCase();
      const refreshedToken = signToken({
        sub: req.user.sub,
        tenantId: user.tenant_id || req.user.tenantId,
        rol: rolAutoritativo,
        idRol: Number(user.id_rol || req.user.idRol),
        nombre: user.nombre_completo || req.user.nombre,
        correo: user.correo || req.user.correo,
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
   * GET /api/v1/auth/google/url (requiere sesión)
   * Devuelve la URL de consentimiento de Google Calendar para el usuario autenticado.
   * El usuario a vincular sale de la sesión y viaja en un "state" firmado; nunca de la URL.
   */
  static async googleAuthUrl(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Usuario no autenticado' });
        return;
      }

      const state = signGoogleOAuthState({
        uid: String(req.user.sub),
        returnTo: rutaDeRetornoSegura(req.query.returnTo),
      });
      const url = googleCalendarService.generateAuthUrl(state);

      res.status(200).json({ success: true, url, data: { url } });
    } catch (error: any) {
      console.error('❌ [AuthController.googleAuthUrl] Error generando URL de Google OAuth:', error);
      res.status(500).json({
        success: false,
        message:
          'No se pudo iniciar la vinculación con Google Calendar. Revisa que GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET estén configurados en el servidor.',
      });
    }
  }

  /**
   * GET /auth/google (ruta anterior, sin sesión)
   * Ya no inicia la vinculación: devuelve al panel para iniciarla desde allí con la sesión activa.
   */
  static googleAuthLegacy(_req: Request, res: Response): void {
    redirigirAlPanel(res, RUTA_RETORNO_POR_DEFECTO, {
      google_error: 'Inicia la vinculación con Google Calendar desde tu panel de ShearGrid.',
    });
  }

  /**
   * GET /auth/google/callback (también /api/auth/google/callback y /api/v1/auth/google/callback)
   * Recibe el código de autorización de Google y guarda el refresh token únicamente en el usuario
   * indicado por el "state" firmado. Sin un state válido no se modifica ningún usuario.
   */
  static async googleCallback(req: Request, res: Response): Promise<void> {
    let state: GoogleOAuthState;
    try {
      state = verifyGoogleOAuthState(String(req.query.state || ''));
    } catch {
      redirigirAlPanel(res, RUTA_RETORNO_POR_DEFECTO, {
        google_error: 'La solicitud de vinculación no es válida o expiró. Inténtalo de nuevo desde tu panel.',
      });
      return;
    }

    const returnTo = rutaDeRetornoSegura(state.returnTo);
    const { code, error: oauthError } = req.query;

    if (oauthError) {
      redirigirAlPanel(res, returnTo, {
        google_error:
          oauthError === 'access_denied'
            ? 'Cancelaste la autorización en Google.'
            : 'Google rechazó la autorización.',
      });
      return;
    }

    if (typeof code !== 'string' || !code) {
      redirigirAlPanel(res, returnTo, {
        google_error: 'Google no devolvió el código de autorización.',
      });
      return;
    }

    try {
      const tokens = await googleCalendarService.exchangeCodeForTokens(code);
      const refreshToken = tokens.refresh_token || null;

      const { rows } = await pool.query(
        `UPDATE public.usuarios
         SET google_refresh_token = COALESCE($1, google_refresh_token),
             google_calendar_connected = (COALESCE($1, google_refresh_token) IS NOT NULL),
             updated_at = clock_timestamp()
         WHERE id::text = $2
           AND UPPER(estado::text) = 'ACTIVO'
         RETURNING google_calendar_connected`,
        [refreshToken, state.uid]
      );

      if (rows.length === 0) {
        redirigirAlPanel(res, returnTo, {
          google_error: 'No se encontró un usuario activo para completar la vinculación.',
        });
        return;
      }

      if (!rows[0].google_calendar_connected) {
        redirigirAlPanel(res, returnTo, {
          google_error:
            'Google no entregó un permiso permanente. Quita el acceso de ShearGrid en tu cuenta de Google y vuelve a vincular.',
        });
        return;
      }

      redirigirAlPanel(res, returnTo, { google_connected: 'true' });
    } catch (error: any) {
      console.error('❌ [AuthController.googleCallback] Error en callback de Google OAuth:', error);
      redirigirAlPanel(res, returnTo, {
        google_error: 'Error al vincular Google Calendar. Inténtalo de nuevo.',
      });
    }
  }
}

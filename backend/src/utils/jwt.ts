import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { JwtUserPayload } from '../types/auth';

const ALGORITMO = 'HS256' as const;

/** Firma el token de sesión. Caduca según JWT_EXPIRES_IN (7 días por defecto). */
export function signToken(payload: JwtUserPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    algorithm: ALGORITMO,
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  });
}

/** Verifica firma y caducidad del token de sesión. Lanza un error si no es válido. */
export function verifyToken(token: string): JwtUserPayload {
  const decoded = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITMO] });
  if (typeof decoded === 'string' || typeof decoded.sub !== 'string' || !decoded.sub) {
    throw new Error('El token no corresponde a una sesión de usuario');
  }
  return decoded as unknown as JwtUserPayload;
}

// ---------------------------------------------------------------------------
// "state" firmado para la vinculación con Google Calendar (OAuth 2.0)
// ---------------------------------------------------------------------------

const PROPOSITO_GOOGLE_OAUTH = 'google_oauth';
const VIGENCIA_STATE_GOOGLE = '10m';

export interface GoogleOAuthState {
  /** Usuario autenticado que inició la vinculación. */
  uid: string;
  /** Ruta del frontend a la que se vuelve al terminar. */
  returnTo: string;
}

/**
 * El "state" viaja por el navegador hasta Google y vuelve al callback. Va firmado para que el
 * callback solo acepte vinculaciones iniciadas por un usuario autenticado de BarberFlow.
 * Usa "uid" (no "sub") a propósito: así nunca sirve como token de sesión.
 */
export function signGoogleOAuthState(state: GoogleOAuthState): string {
  return jwt.sign(
    { purpose: PROPOSITO_GOOGLE_OAUTH, uid: state.uid, returnTo: state.returnTo },
    env.jwtSecret,
    { algorithm: ALGORITMO, expiresIn: VIGENCIA_STATE_GOOGLE }
  );
}

export function verifyGoogleOAuthState(rawState: string): GoogleOAuthState {
  const decoded = jwt.verify(rawState, env.jwtSecret, { algorithms: [ALGORITMO] });
  if (
    typeof decoded === 'string' ||
    decoded.purpose !== PROPOSITO_GOOGLE_OAUTH ||
    typeof decoded.uid !== 'string' ||
    !decoded.uid ||
    typeof decoded.returnTo !== 'string'
  ) {
    throw new Error('El state de Google OAuth no es válido');
  }
  return { uid: decoded.uid, returnTo: decoded.returnTo };
}

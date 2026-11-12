import dotenv from 'dotenv';
import path from 'path';

// Carga única del .env: primero backend/.env y luego el de la raíz del repositorio.
// dotenv no pisa variables ya definidas, así que gana la primera que aparezca.
const ENV_FILES = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../.env'),
  path.resolve(__dirname, '../../.env'),
  path.resolve(__dirname, '../../../.env'),
];
for (const file of ENV_FILES) {
  dotenv.config({ path: file });
}

/** Clave que el código traía por defecto. Está publicada en el repositorio, así que nunca se acepta. */
const CLAVE_JWT_PUBLICADA = 'barberflow_jwt_secret_production_key_2026';
const LONGITUD_MINIMA_JWT_SECRET = 32;

function leerJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim() ?? '';
  if (secret.length < LONGITUD_MINIMA_JWT_SECRET || secret === CLAVE_JWT_PUBLICADA) {
    throw new Error(
      '[Config] JWT_SECRET no está definido o es inseguro. Define en el .env (y en las variables de ' +
        `entorno del despliegue) una clave aleatoria de al menos ${LONGITUD_MINIMA_JWT_SECRET} caracteres. ` +
        'Puedes generarla con: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
    );
  }
  return secret;
}

/**
 * Configuración validada al arrancar. Si falta algo imprescindible el servidor no inicia,
 * en vez de funcionar con valores por defecto inseguros.
 */
export const env = {
  jwtSecret: leerJwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
} as const;

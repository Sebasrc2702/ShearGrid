/**
 * Asigna una contraseña nueva a un usuario existente.
 *
 * Uso (desde la carpeta backend):
 *   npm run user:reset-password -- correo@ejemplo.com
 *
 * La contraseña se pide por teclado para que no quede guardada en el historial de la terminal.
 */
import readline from 'readline';
import { pool } from '../config/db';
import { hashPassword } from '../utils/hash';

const LONGITUD_MINIMA = 8;

function preguntar(texto: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(texto, (respuesta) => {
      rl.close();
      resolve(respuesta.trim());
    });
  });
}

async function main(): Promise<void> {
  const correo = (process.argv[2] || '').trim().toLowerCase();
  if (!correo) {
    console.error('Uso: npm run user:reset-password -- correo@ejemplo.com');
    process.exitCode = 1;
    return;
  }

  const nueva = await preguntar(`Nueva contraseña para ${correo} (mínimo ${LONGITUD_MINIMA} caracteres): `);
  if (nueva.length < LONGITUD_MINIMA) {
    console.error(`La contraseña debe tener al menos ${LONGITUD_MINIMA} caracteres. No se hizo ningún cambio.`);
    process.exitCode = 1;
    return;
  }

  const { rowCount } = await pool.query(
    'UPDATE usuarios SET contrasena_hash = $1, updated_at = clock_timestamp() WHERE LOWER(correo) = $2',
    [hashPassword(nueva), correo]
  );

  if (!rowCount) {
    console.error(`No existe ningún usuario con el correo ${correo}. No se hizo ningún cambio.`);
    process.exitCode = 1;
    return;
  }

  console.log(`✅ Contraseña actualizada para ${correo}.`);
}

main()
  .catch((error) => {
    console.error('❌ No se pudo actualizar la contraseña:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

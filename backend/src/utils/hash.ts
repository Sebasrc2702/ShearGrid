import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const BCRYPT_RONDAS = 10;
const FORMATO_BCRYPT = /^\$2[abxy]\$\d{2}\$/;

// Formato heredado: PBKDF2-SHA512 con sal fija (128 caracteres hexadecimales).
// Solo se acepta para que esas cuentas puedan entrar y migrar a bcrypt en ese mismo inicio de sesión.
const SAL_PBKDF2_HEREDADA = 'barberflow_salt_2026';
const FORMATO_PBKDF2_HEREDADO = /^[0-9a-f]{128}$/i;

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, BCRYPT_RONDAS);
}

function igualesEnTiempoConstante(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  return bufferA.length === bufferB.length && crypto.timingSafeEqual(bufferA, bufferB);
}

/**
 * Compara la contraseña escrita contra el hash guardado.
 * Un valor guardado que no sea un hash reconocido (texto plano, marcadores "demo", vacío) nunca
 * valida: esa cuenta necesita que se le asigne una contraseña nueva.
 */
export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!password || !storedHash) return false;

  if (FORMATO_BCRYPT.test(storedHash)) {
    try {
      return bcrypt.compareSync(password, storedHash);
    } catch {
      return false;
    }
  }

  if (FORMATO_PBKDF2_HEREDADO.test(storedHash)) {
    const calculado = crypto
      .pbkdf2Sync(password, SAL_PBKDF2_HEREDADA, 1000, 64, 'sha512')
      .toString('hex');
    return igualesEnTiempoConstante(calculado, storedHash.toLowerCase());
  }

  return false;
}

/** Indica si el hash guardado debe regenerarse con bcrypt tras un inicio de sesión correcto. */
export function needsRehash(storedHash: string): boolean {
  return !FORMATO_BCRYPT.test(storedHash);
}

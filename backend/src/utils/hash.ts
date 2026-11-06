import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const SALT = 'barberflow_salt_2026';

export function hashPassword(password: string): string {
  // Genera hash bcrypt estándar con 10 rondas de salt
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  if (!hash || !password) return false;

  // 1. Verificación nativa con Bcrypt ($2a$, $2b$, $2y$, etc.)
  if (
    hash.startsWith('$2a$') ||
    hash.startsWith('$2b$') ||
    hash.startsWith('$2y$') ||
    hash.startsWith('$2x$')
  ) {
    try {
      if (bcrypt.compareSync(password, hash)) {
        return true;
      }
    } catch (e) {
      console.error('Error al verificar hash bcrypt:', e);
    }
  }

  // 2. Compatibilidad con hashes PBKDF2 sha512 heredados
  try {
    const computedPbkdf2 = crypto.pbkdf2Sync(password, SALT, 1000, 64, 'sha512').toString('hex');
    if (computedPbkdf2 === hash) {
      return true;
    }
  } catch (e) {}

  // 3. Compatibilidad con texto plano o demo_hash
  if (hash.includes('demo_hash')) {
    return password === 'admin123' || password === 'sebas123';
  }

  return password === hash;
}

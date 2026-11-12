import './setup';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { hashPassword, needsRehash, verifyPassword } from '../src/utils/hash';

describe('contraseñas', () => {
  const hash = hashPassword('Secreta-2026');

  it('acepta la contraseña correcta', () => {
    assert.equal(verifyPassword('Secreta-2026', hash), true);
  });

  it('rechaza una contraseña incorrecta', () => {
    assert.equal(verifyPassword('otra-cosa', hash), false);
  });

  it('no acepta el propio hash como contraseña', () => {
    assert.equal(verifyPassword(hash, hash), false);
  });

  it('no valida contraseñas guardadas en texto plano', () => {
    assert.equal(verifyPassword('admin123', 'admin123'), false);
  });

  it('no acepta las contraseñas de demostración para hashes "demo_hash"', () => {
    assert.equal(verifyPassword('admin123', 'demo_hash_admin'), false);
    assert.equal(verifyPassword('sebas123', 'demo_hash'), false);
    assert.equal(verifyPassword('demo_hash', 'demo_hash'), false);
  });

  it('rechaza valores vacíos', () => {
    assert.equal(verifyPassword('', hash), false);
    assert.equal(verifyPassword('Secreta-2026', ''), false);
    assert.equal(verifyPassword('Secreta-2026', null), false);
  });

  it('acepta el formato PBKDF2 heredado y pide migrarlo a bcrypt', () => {
    const heredado = crypto
      .pbkdf2Sync('Antigua-2025', 'barberflow_salt_2026', 1000, 64, 'sha512')
      .toString('hex');

    assert.equal(verifyPassword('Antigua-2025', heredado), true);
    assert.equal(verifyPassword('incorrecta', heredado), false);
    assert.equal(verifyPassword(heredado, heredado), false);
    assert.equal(needsRehash(heredado), true);
  });

  it('un hash bcrypt no necesita migrarse', () => {
    assert.equal(needsRehash(hash), false);
  });
});

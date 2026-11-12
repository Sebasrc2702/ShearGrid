import { TENANT_ID, USER_ID, mockDb, queries } from './helpers';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { AuthError, AuthService } from '../src/services/auth.service';
import { hashPassword, verifyPassword } from '../src/utils/hash';
import { verifyToken } from '../src/utils/jwt';

function usuarioCon(contrasenaHash: string) {
  return {
    id: USER_ID,
    tenant_id: TENANT_ID,
    id_rol: 2,
    nombre_completo: 'Dueña de Prueba',
    correo: 'duena@example.com',
    contrasena_hash: contrasenaHash,
    rol: 'OWNER',
    estado: 'ACTIVO',
    foto_url: null,
    google_calendar_connected: false,
    rol_nombre: 'OWNER',
    tenant_nombre: 'Barbería de Prueba',
    tenant_estado_cuenta: 'ACTIVO',
  };
}

/** Base simulada con un único usuario; las demás consultas (permisos) no devuelven filas. */
function mockUsuario(contrasenaHash: string | null): void {
  mockDb((sql) => {
    if (/WHERE LOWER\(u\.correo\) = LOWER\(\$1\)/.test(sql)) {
      return { rows: contrasenaHash === null ? [] : [usuarioCon(contrasenaHash)] };
    }
    return { rows: [] };
  });
}

const rechazaCon401 = (error: unknown) => error instanceof AuthError && error.statusCode === 401;

describe('inicio de sesión', () => {
  it('entra con la contraseña correcta y devuelve un token válido', async () => {
    mockUsuario(hashPassword('Secreta-2026'));
    const resultado = await AuthService.login('Duena@Example.com', 'Secreta-2026');
    assert.equal(verifyToken(resultado.token).sub, USER_ID);
    assert.equal(queries.some((q) => /^\s*UPDATE/i.test(q.sql)), false);
  });

  it('no deja entrar enviando el hash como contraseña', async () => {
    const hash = hashPassword('Secreta-2026');
    mockUsuario(hash);
    await assert.rejects(AuthService.login('duena@example.com', hash), rechazaCon401);
  });

  it('no deja entrar con las contraseñas de demostración', async () => {
    mockUsuario('demo_hash_owner');
    await assert.rejects(AuthService.login('duena@example.com', 'admin123'), rechazaCon401);
    await assert.rejects(AuthService.login('duena@example.com', 'sebas123'), rechazaCon401);
  });

  it('no deja entrar a cuentas con la contraseña guardada en texto plano', async () => {
    mockUsuario('Secreta-2026');
    await assert.rejects(AuthService.login('duena@example.com', 'Secreta-2026'), rechazaCon401);
  });

  it('responde igual cuando el correo no existe', async () => {
    mockUsuario(null);
    await assert.rejects(AuthService.login('nadie@example.com', 'Secreta-2026'), rechazaCon401);
  });

  it('migra a bcrypt una cuenta con el hash heredado al entrar', async () => {
    const heredado = crypto
      .pbkdf2Sync('Antigua-2025', 'barberflow_salt_2026', 1000, 64, 'sha512')
      .toString('hex');
    mockUsuario(heredado);

    await AuthService.login('duena@example.com', 'Antigua-2025');

    const update = queries.find((q) => /^\s*UPDATE usuarios SET contrasena_hash/i.test(q.sql));
    assert.ok(update, 'debe actualizar el hash');
    assert.equal(update.params[1], USER_ID);
    assert.equal(verifyPassword('Antigua-2025', String(update.params[0])), true);
    assert.match(String(update.params[0]), /^\$2[ab]\$/);
  });
});

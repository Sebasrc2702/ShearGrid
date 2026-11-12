import './setup';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import {
  signGoogleOAuthState,
  signToken,
  verifyGoogleOAuthState,
  verifyToken,
} from '../src/utils/jwt';

const SECRET = process.env.JWT_SECRET as string;
const payload = {
  sub: '11111111-1111-4111-8111-111111111111',
  tenantId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  rol: 'OWNER',
  idRol: 2,
  nombre: 'Dueña de Prueba',
  correo: 'duena@example.com',
};

describe('tokens de sesión', () => {
  it('firma y verifica un token válido', () => {
    const decoded = verifyToken(signToken(payload));
    assert.equal(decoded.sub, payload.sub);
    assert.equal(decoded.rol, 'OWNER');
  });

  it('rechaza un token vencido', () => {
    const vencido = jwt.sign(payload, SECRET, { algorithm: 'HS256', expiresIn: -60 });
    assert.throws(() => verifyToken(vencido), /expired/);
  });

  it('rechaza un token firmado con la clave que estaba publicada en el código', () => {
    const falsificado = jwt.sign(
      { ...payload, rol: 'SUPERADMIN' },
      'barberflow_jwt_secret_production_key_2026',
      { algorithm: 'HS256', expiresIn: '7d' }
    );
    assert.throws(() => verifyToken(falsificado), /invalid signature/);
  });

  it('rechaza un token sin firma (alg "none")', () => {
    const sinFirma = jwt.sign(payload, '', { algorithm: 'none' });
    assert.throws(() => verifyToken(sinFirma));
  });

  it('rechaza un token manipulado', () => {
    const [header, , signature] = signToken(payload).split('.');
    const cuerpoFalso = Buffer.from(JSON.stringify({ ...payload, rol: 'SUPERADMIN' })).toString('base64url');
    assert.throws(() => verifyToken(`${header}.${cuerpoFalso}.${signature}`));
  });
});

describe('state de Google OAuth', () => {
  it('conserva el usuario y la ruta de retorno', () => {
    const state = signGoogleOAuthState({ uid: payload.sub, returnTo: '/agenda' });
    assert.deepEqual(verifyGoogleOAuthState(state), { uid: payload.sub, returnTo: '/agenda' });
  });

  it('rechaza un state vacío, inventado o sin firma válida', () => {
    assert.throws(() => verifyGoogleOAuthState(''));
    assert.throws(() => verifyGoogleOAuthState('cualquier-cosa'));

    // Formato anterior: JSON en base64 sin firmar, con el usuario elegido por quien arma la URL
    const sinFirmar = Buffer.from(JSON.stringify({ userId: payload.sub, returnTo: '/agenda' })).toString('base64url');
    assert.throws(() => verifyGoogleOAuthState(sinFirmar));

    const otraClave = jwt.sign({ purpose: 'google_oauth', uid: payload.sub, returnTo: '/agenda' }, 'otra-clave-distinta');
    assert.throws(() => verifyGoogleOAuthState(otraClave));
  });

  it('un token de sesión no sirve como state, ni un state como token de sesión', () => {
    assert.throws(() => verifyGoogleOAuthState(signToken(payload)));
    assert.throws(() => verifyToken(signGoogleOAuthState({ uid: payload.sub, returnTo: '/agenda' })));
  });
});

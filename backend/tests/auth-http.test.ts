import {
  OTHER_USER_ID,
  TENANT_ID,
  TestApp,
  USER_ID,
  bearer,
  isSessionLookup,
  mockDb,
  mockSessionUser,
  queries,
  sessionRow,
  startApp,
  tokenFor,
} from './helpers';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { googleCalendarService } from '../src/services/googleCalendar.service';
import { verifyGoogleOAuthState, verifyToken } from '../src/utils/jwt';

// Google simulado: no se hace ninguna llamada real durante las pruebas.
let tokensDeGoogle: { refresh_token?: string | null; access_token?: string | null } = {};
const google = googleCalendarService as unknown as {
  generateAuthUrl: (state?: string) => string;
  exchangeCodeForTokens: (code: string) => Promise<typeof tokensDeGoogle>;
};
google.generateAuthUrl = (state) =>
  `https://accounts.google.test/o/oauth2/auth?state=${encodeURIComponent(state ?? '')}`;
google.exchangeCodeForTokens = async () => tokensDeGoogle;

const OWNER = { rol: 'OWNER', id_rol: 2 };
const SUPERADMIN = { rol: 'SUPERADMIN', id_rol: 1, tenant_id: null, tenant_estado: '' };
const filaUsuario = {
  id: OTHER_USER_ID,
  tenant_id: TENANT_ID,
  nombre: 'Otro Usuario',
  email: 'otro@example.com',
  id_rol: 3,
  rol: 'BARBER',
  rol_nombre: 'BARBER',
  estado: 'activo',
};

let app: TestApp;
before(async () => {
  app = await startApp();
});
after(async () => {
  await app.close();
});

function request(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${app.url}${path}`, { redirect: 'manual', ...init });
}

function json(method: string, body: unknown, headers: Record<string, string>): RequestInit {
  return { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', ...headers } };
}

const escrituras = () => queries.filter((q) => /^\s*(INSERT|UPDATE|DELETE)/i.test(q.sql));

describe('validación de la sesión en cada petición', () => {
  it('sin token responde 401', async () => {
    mockDb(() => ({ rows: [] }));
    const res = await request('/modulos');
    assert.equal(res.status, 401);
    assert.equal(queries.length, 0);
  });

  it('con token válido y usuario activo deja pasar', async () => {
    mockSessionUser();
    const res = await request('/modulos', { headers: bearer(tokenFor()) });
    assert.equal(res.status, 200);
    assert.deepEqual(queries[0].params, [USER_ID]);
  });

  it('un usuario desactivado pierde el acceso aunque su token siga vigente', async () => {
    mockSessionUser({ estado: 'INACTIVO' });
    const res = await request('/modulos', { headers: bearer(tokenFor()) });
    assert.equal(res.status, 401);
  });

  it('un usuario eliminado pierde el acceso', async () => {
    mockDb(() => ({ rows: [] }));
    const res = await request('/modulos', { headers: bearer(tokenFor()) });
    assert.equal(res.status, 401);
  });

  it('si la barbería está suspendida no deja pasar', async () => {
    mockSessionUser({ tenant_estado: 'SUSPENDIDO' });
    const res = await request('/modulos', { headers: bearer(tokenFor()) });
    assert.equal(res.status, 401);
  });

  it('el rol sale de la base de datos, no de lo que diga el token', async () => {
    mockSessionUser({ rol: 'BARBER' });
    const tokenQueDiceSuperadmin = tokenFor(USER_ID, { rol: 'SUPERADMIN', idRol: 1, tenantId: null });
    const res = await request('/seguridad/modulos', { headers: bearer(tokenQueDiceSuperadmin) });
    assert.equal(res.status, 403);
  });
});

describe('GET /auth/verify/:id', () => {
  it('sin token responde 401 y no consulta ningún usuario', async () => {
    mockDb(() => ({ rows: [filaUsuario] }));
    const res = await request(`/auth/verify/${OTHER_USER_ID}`);
    assert.equal(res.status, 401);
    assert.equal(queries.length, 0);
  });

  it('no entrega el token de otro usuario', async () => {
    mockSessionUser({}, () => ({ rows: [filaUsuario] }));
    const res = await request(`/auth/verify/${OTHER_USER_ID}`, { headers: bearer(tokenFor()) });
    const body = await res.json();
    assert.equal(res.status, 403);
    assert.equal(body.token, undefined);
  });

  it('renueva el token del propio usuario', async () => {
    mockSessionUser({}, () => ({ rows: [{ ...filaUsuario, id: USER_ID }] }));
    const res = await request(`/auth/verify/${USER_ID}`, { headers: bearer(tokenFor()) });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(verifyToken(body.token).sub, USER_ID);
    assert.equal(body.data.id, USER_ID);
  });
});

describe('registro público', () => {
  it('está deshabilitado y no crea ningún usuario', async () => {
    mockDb(() => ({ rows: [] }));
    const res = await request(
      '/auth/register',
      json('POST', { nombre: 'Intruso', correo: 'intruso@example.com', contrasena: 'Intruso-2026' }, {})
    );
    assert.equal(res.status, 403);
    assert.equal(queries.length, 0);
  });
});

describe('vinculación con Google Calendar', () => {
  const stateDe = (url: string) => verifyGoogleOAuthState(new URL(url).searchParams.get('state') ?? '');

  it('pedir la URL exige sesión', async () => {
    mockDb(() => ({ rows: [] }));
    const res = await request('/auth/google/url?returnTo=/agenda');
    assert.equal(res.status, 401);
  });

  it('el usuario a vincular es el de la sesión, no el que venga en la URL', async () => {
    mockSessionUser();
    const res = await request(`/auth/google/url?returnTo=/agenda&userId=${OTHER_USER_ID}`, {
      headers: bearer(tokenFor()),
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(stateDe(body.url), { uid: USER_ID, returnTo: '/agenda' });
  });

  it('una ruta de retorno externa se reemplaza por la ruta por defecto', async () => {
    mockSessionUser();
    for (const returnTo of ['https://malicioso.test/x', '//malicioso.test', '/agenda?x=1']) {
      const res = await request(`/auth/google/url?returnTo=${encodeURIComponent(returnTo)}`, {
        headers: bearer(tokenFor()),
      });
      const body = await res.json();
      assert.equal(stateDe(body.url).returnTo, '/negocio/horarios');
    }
  });

  it('el callback sin state no modifica ningún usuario', async () => {
    mockDb(() => ({ rows: [] }));
    tokensDeGoogle = { refresh_token: 'refresh-del-atacante' };
    const res = await request('/auth/google/callback?code=codigo-valido');
    assert.equal(res.status, 302);
    assert.match(res.headers.get('location') ?? '', /google_error=/);
    assert.equal(queries.length, 0);
  });

  it('el callback rechaza el state sin firmar del formato anterior', async () => {
    mockDb(() => ({ rows: [] }));
    tokensDeGoogle = { refresh_token: 'refresh-del-atacante' };
    const stateAnterior = Buffer.from(
      JSON.stringify({ userId: OTHER_USER_ID, returnTo: '/agenda' })
    ).toString('base64url');
    const res = await request(`/auth/google/callback?code=codigo-valido&state=${stateAnterior}`);
    assert.equal(res.status, 302);
    assert.match(res.headers.get('location') ?? '', /google_error=/);
    assert.equal(queries.length, 0);
  });

  it('con state válido guarda el refresh token solo en ese usuario', async () => {
    mockSessionUser();
    const urlRes = await request('/auth/google/url?returnTo=/agenda', { headers: bearer(tokenFor()) });
    const state = new URL((await urlRes.json()).url).searchParams.get('state') ?? '';

    mockDb(() => ({ rows: [{ google_calendar_connected: true }] }));
    tokensDeGoogle = { refresh_token: 'refresh-de-prueba', access_token: 'access-de-prueba' };
    const res = await request(`/auth/google/callback?code=codigo-valido&state=${encodeURIComponent(state)}`);

    const destino = new URL(res.headers.get('location') ?? '');
    assert.equal(res.status, 302);
    assert.equal(destino.pathname, '/agenda');
    assert.equal(destino.searchParams.get('google_connected'), 'true');

    assert.equal(queries.length, 1);
    assert.match(queries[0].sql, /WHERE id::text = \$2/);
    assert.deepEqual(queries[0].params, ['refresh-de-prueba', USER_ID]);
  });

  it('si Google no entrega refresh token no guarda el access token en su lugar', async () => {
    mockSessionUser();
    const urlRes = await request('/auth/google/url?returnTo=/agenda', { headers: bearer(tokenFor()) });
    const state = new URL((await urlRes.json()).url).searchParams.get('state') ?? '';

    mockDb(() => ({ rows: [{ google_calendar_connected: false }] }));
    tokensDeGoogle = { access_token: 'access-de-prueba' };
    const res = await request(`/auth/google/callback?code=codigo-valido&state=${encodeURIComponent(state)}`);

    assert.match(res.headers.get('location') ?? '', /google_error=/);
    assert.deepEqual(queries[0].params, [null, USER_ID]);
  });

  it('la ruta anterior /auth/google ya no inicia nada', async () => {
    mockDb(() => ({ rows: [] }));
    const res = await request(`/auth/google?userId=${OTHER_USER_ID}`);
    assert.equal(res.status, 302);
    assert.match(res.headers.get('location') ?? '', /google_error=/);
    assert.equal(queries.length, 0);
  });
});

describe('módulo de seguridad (usuarios, roles y permisos)', () => {
  it('un BARBER no puede listar ni modificar usuarios, ni tocar permisos', async () => {
    mockSessionUser({ rol: 'BARBER' });
    const headers = bearer(tokenFor());

    const respuestas = await Promise.all([
      request('/seguridad/usuarios', { headers }),
      request(`/seguridad/usuarios/${OTHER_USER_ID}`, json('PUT', { password: 'Nueva-Clave-2026', id_rol: 2 }, headers)),
      request(`/seguridad/usuarios/${OTHER_USER_ID}/estado`, json('PATCH', { estado: 'INACTIVO' }, headers)),
      request(`/seguridad/usuarios/${OTHER_USER_ID}`, { method: 'DELETE', headers }),
      request('/seguridad/roles/3/opciones/1/permisos', json('PUT', { puede_crear: true }, headers)),
    ]);

    assert.deepEqual(respuestas.map((r) => r.status), [403, 403, 403, 403, 403]);
    assert.equal(escrituras().length, 0);
  });

  it('un OWNER gestiona usuarios pero no la configuración global de permisos', async () => {
    mockSessionUser(OWNER);
    const headers = bearer(tokenFor());

    assert.equal((await request('/seguridad/usuarios', { headers })).status, 200);

    const globales = await Promise.all([
      request('/seguridad/roles/3/opciones/1/permisos', json('PUT', { puede_crear: true }, headers)),
      request('/seguridad/permisos', json('PUT', { id_rol: 3, id_opcion: 1, puede_crear: true }, headers)),
      request('/seguridad/roles', json('POST', { nombre: 'NUEVO', clonar_id_rol: 1 }, headers)),
      request('/seguridad/opciones/1/toggle', json('PUT', { activo: false }, headers)),
      request('/seguridad/modulos', json('POST', { nombre: 'X', codigo: 'MOD_X' }, headers)),
    ]);

    assert.deepEqual(globales.map((r) => r.status), [403, 403, 403, 403, 403]);
    assert.equal(escrituras().length, 0);
  });

  it('el SUPERADMIN sí puede cambiar permisos', async () => {
    mockSessionUser(SUPERADMIN);
    const res = await request(
      '/seguridad/roles/3/opciones/1/permisos',
      json('PUT', { puede_crear: true }, bearer(tokenFor()))
    );
    assert.equal(res.status, 200);
    assert.equal(escrituras().length, 1);
  });

  it('un OWNER desactiva a un usuario solo dentro de su barbería', async () => {
    mockSessionUser(OWNER, (sql) =>
      /^\s*UPDATE usuarios/i.test(sql) ? { rows: [{ id: OTHER_USER_ID }] } : { rows: [filaUsuario] }
    );
    const res = await request(
      `/seguridad/usuarios/${OTHER_USER_ID}/estado`,
      json('PATCH', { estado: 'INACTIVO' }, bearer(tokenFor()))
    );
    assert.equal(res.status, 200);

    const update = escrituras()[0];
    assert.match(update.sql, /tenant_id = \$8::uuid AND UPPER\(COALESCE\(rol::text, ''\)\) <> 'SUPERADMIN'/);
    assert.equal(update.params[5], 'INACTIVO');
    assert.equal(update.params[6], OTHER_USER_ID);
    assert.equal(update.params[7], TENANT_ID);
  });

  it('nadie puede desactivar ni eliminar su propia cuenta', async () => {
    mockSessionUser(OWNER);
    const headers = bearer(tokenFor());
    const desactivar = await request(`/seguridad/usuarios/${USER_ID}/estado`, json('PATCH', { estado: 'INACTIVO' }, headers));
    const eliminar = await request(`/seguridad/usuarios/${USER_ID}`, { method: 'DELETE', headers });
    assert.equal(desactivar.status, 400);
    assert.equal(eliminar.status, 400);
    assert.equal(escrituras().length, 0);
  });

  it('rechaza contraseñas de menos de 8 caracteres', async () => {
    mockSessionUser(OWNER);
    const res = await request(
      '/seguridad/usuarios',
      json('POST', { nombre: 'Nuevo', correo: 'nuevo@example.com', contrasena: 'corta' }, bearer(tokenFor()))
    );
    assert.equal(res.status, 400);
    assert.equal(escrituras().length, 0);
  });

  it('un OWNER crea usuarios siempre en su propia barbería', async () => {
    mockDb((sql) => {
      if (isSessionLookup(sql)) return { rows: [sessionRow(OWNER)] };
      if (/LOWER\(u\.correo\) = LOWER\(\$1\)/.test(sql)) return { rows: [] };
      if (/^\s*INSERT INTO usuarios/i.test(sql)) return { rows: [{ id: OTHER_USER_ID }] };
      return { rows: [filaUsuario] };
    });

    const res = await request(
      '/seguridad/usuarios',
      json(
        'POST',
        {
          nombre: 'Nuevo Barbero',
          correo: 'nuevo@example.com',
          contrasena: 'Clave-Segura-2026',
          id_rol: 1,
          rol: 'SUPERADMIN',
          tenant_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        },
        bearer(tokenFor())
      )
    );
    assert.equal(res.status, 201);

    const insert = escrituras()[0];
    assert.equal(insert.params[3], 3, 'no se puede crear un SUPERADMIN: queda como BARBER');
    assert.equal(insert.params[4], 'BARBER');
    assert.equal(insert.params[6], TENANT_ID, 'se ignora el tenant_id enviado por el cliente');
    assert.notEqual(insert.params[2], 'Clave-Segura-2026', 'la contraseña se guarda como hash');
  });
});

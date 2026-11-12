import { OTHER_USER_ID, TENANT_ID, fechaFutura, isJornadaLookup, mockDb, queries } from './helpers';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Request, Response } from 'express';
import { googleCalendarService } from '../src/services/googleCalendar.service';

// El servicio de correo real abre una conexión SMTP al importarse: se sustituye por uno inerte
// que solo registra lo que se le pide enviar.
const correosEnviados: { clienteCorreo: string; tokenConfirmacion: string }[] = [];
const emailServicePath = require.resolve('../src/services/email.service');
require.cache[emailServicePath] = {
  id: emailServicePath,
  filename: emailServicePath,
  loaded: true,
  exports: {
    emailService: {
      sendClienteConfirmacion: async (opciones: { clienteCorreo: string; tokenConfirmacion: string }) => {
        correosEnviados.push(opciones);
      },
    },
  },
} as unknown as NodeJS.Module;

const { PublicController } =
  require('../src/controllers/public.controller') as typeof import('../src/controllers/public.controller');

// Google Calendar simulado
(googleCalendarService as unknown as { syncCita: unknown }).syncCita = async () => ({
  success: true,
  googleEventId: 'evento-de-prueba',
  htmlLink: 'https://calendar.google.test/evento-de-prueba',
});

const TOKEN_CONFIRMACION = '33333333-3333-4333-8333-333333333333';
const REFRESH_TOKEN_BARBERO = 'refresh-token-secreto-del-barbero';
const CORREO_BARBERO = 'barbero@example.com';

function llamar(
  handler: (req: Request, res: Response) => Promise<void>,
  req: Partial<Request>
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    let status = 200;
    const res = {
      status(code: number) {
        status = code;
        return res;
      },
      json(body: unknown) {
        resolve({ status, body });
        return res;
      },
    };
    handler(req as Request, res as unknown as Response).catch(reject);
  });
}

describe('respuestas públicas (sin sesión)', () => {
  it('confirmar una cita no devuelve el token de Google del barbero ni datos internos', async () => {
    mockDb((sql) => {
      if (/c\.token_confirmacion = \$1/.test(sql)) {
        return {
          rows: [
            {
              id: 'cita-1',
              tenant_id: TENANT_ID,
              estado: 'PENDIENTE',
              fecha: '2026-12-01',
              hora_inicio: '10:00:00',
              hora_fin: '10:30:00',
              cliente_nombre: 'Cliente de Prueba',
              cliente_correo: 'cliente@example.com',
              cliente_telefono: '3000000000',
              notas: null,
              google_event_id: null,
              servicio_nombre: 'Corte',
              precio_servicio: '20000',
              barbero_id: OTHER_USER_ID,
              barbero_nombre: 'Barbero de Prueba',
              barbero_correo: CORREO_BARBERO,
              barbero_google_refresh_token: REFRESH_TOKEN_BARBERO,
              negocio_nombre: 'Barbería de Prueba',
              negocio_direccion: 'Calle 1',
              negocio_telefono: '6010000000',
              slug_url: 'barberia-de-prueba',
            },
          ],
        };
      }
      return { rows: [] };
    });

    const { status, body } = await llamar(PublicController.confirmarReserva, {
      params: { token: TOKEN_CONFIRMACION },
    });
    const texto = JSON.stringify(body);

    assert.equal(status, 200);
    assert.equal(texto.includes(REFRESH_TOKEN_BARBERO), false, 'no debe salir el refresh token');
    assert.equal(texto.includes('refresh_token'), false);
    assert.equal(texto.includes(CORREO_BARBERO), false, 'no debe salir el correo del barbero');
    assert.equal(texto.includes(TENANT_ID), false);
    assert.equal(texto.includes(OTHER_USER_ID), false);

    // Lo que la página de confirmación sí necesita
    assert.equal(body.data.estado, 'CONFIRMADA');
    assert.equal(body.data.cliente_nombre, 'Cliente de Prueba');
    assert.equal(body.data.barbero_nombre, 'Barbero de Prueba');
    assert.equal(body.data.negocio_nombre, 'Barbería de Prueba');
    assert.equal(body.data.slug_url, 'barberia-de-prueba');
    assert.equal(body.data.google_sync.htmlLink, 'https://calendar.google.test/evento-de-prueba');
  });

  it('reservar no devuelve el token de confirmación: solo viaja en el correo', async () => {
    correosEnviados.length = 0;
    mockDb((sql) => {
      if (/FROM tenants WHERE/.test(sql)) {
        return { rows: [{ id: TENANT_ID, nombre_comercial: 'Barbería de Prueba', slug_url: 'barberia-de-prueba', estado_cuenta: 'ACTIVO' }] };
      }
      if (/FROM servicios WHERE id = \$1/.test(sql)) {
        return { rows: [{ id: 'servicio-1', nombre: 'Corte', duracion_minutos: 30, precio_referencial: '20000' }] };
      }
      if (/FROM usuarios WHERE id = \$1 AND tenant_id = \$2/.test(sql)) {
        return { rows: [{ id: OTHER_USER_ID, nombre_completo: 'Barbero de Prueba', correo: CORREO_BARBERO }] };
      }
      if (isJornadaLookup(sql)) {
        return { rows: [{ hora_inicio: '08:00:00', hora_fin: '18:00:00', pausa_inicio: null, pausa_fin: null }] };
      }
      if (/^\s*INSERT INTO citas/i.test(sql)) {
        return {
          rows: [
            {
              id: 'cita-1',
              fecha: '2026-12-01',
              hora_inicio: '10:00:00',
              hora_fin: '10:30:00',
              cliente_nombre: 'Cliente de Prueba',
              cliente_correo: 'cliente@example.com',
              token_confirmacion: TOKEN_CONFIRMACION,
              token_cancelacion: '44444444-4444-4444-8444-444444444444',
            },
          ],
        };
      }
      return { rows: [] };
    });

    const { status, body } = await llamar(PublicController.reservarCita, {
      params: { slug: 'barberia-de-prueba' },
      body: {
        servicio_id: 'servicio-1',
        barbero_id: OTHER_USER_ID,
        fecha: fechaFutura(5),
        hora_inicio: '10:00',
        cliente_nombre: 'Cliente de Prueba',
        cliente_telefono: '3000000000',
        cliente_correo: 'cliente@example.com',
      },
    });
    const texto = JSON.stringify(body);

    assert.equal(status, 201);
    assert.equal(texto.includes(TOKEN_CONFIRMACION), false, 'no debe salir el token de confirmación');
    assert.equal(texto.includes('token'), false);
    assert.equal(texto.includes(CORREO_BARBERO), false);
    assert.equal(body.data.cliente_correo, 'cliente@example.com');

    assert.equal(correosEnviados.length, 1);
    assert.equal(correosEnviados[0].clienteCorreo, 'cliente@example.com');
    assert.equal(correosEnviados[0].tokenConfirmacion, TOKEN_CONFIRMACION);
  });

  it('la página pública de la barbería no pide el correo de los barberos', async () => {
    mockDb((sql) => {
      if (/FROM tenants/.test(sql)) {
        return { rows: [{ id: TENANT_ID, nombre_comercial: 'Barbería de Prueba', slug_url: 'barberia-de-prueba', estado_cuenta: 'ACTIVO' }] };
      }
      return { rows: [] };
    });

    const { status } = await llamar(PublicController.getBarberiaBySlug, {
      params: { slug: 'barberia-de-prueba' },
    });
    assert.equal(status, 200);

    const consultaBarberos = queries.find((q) => /FROM usuarios/.test(q.sql));
    assert.ok(consultaBarberos, 'debe consultar los barberos');
    assert.equal(/correo/.test(consultaBarberos.sql), false);
    assert.equal(/google_refresh_token/.test(consultaBarberos.sql), false);
  });
});

describe('validación de la reserva pública', () => {
  const SLUG = 'barberia-de-prueba';

  function mockReserva(opciones: { jornada?: boolean; citasOcupadas?: { hora_inicio: string; hora_fin: string }[]; errorAlInsertar?: unknown } = {}) {
    const { jornada = true, citasOcupadas = [], errorAlInsertar } = opciones;
    mockDb((sql) => {
      if (/FROM tenants WHERE/.test(sql)) {
        return { rows: [{ id: TENANT_ID, nombre_comercial: 'Barbería de Prueba', slug_url: SLUG, estado_cuenta: 'ACTIVO' }] };
      }
      if (/FROM servicios WHERE id = \$1/.test(sql)) {
        return { rows: [{ id: 'servicio-1', nombre: 'Corte', duracion_minutos: 30, precio_referencial: '20000' }] };
      }
      if (/FROM usuarios WHERE id = \$1 AND tenant_id = \$2/.test(sql)) {
        return { rows: [{ id: OTHER_USER_ID, nombre_completo: 'Barbero de Prueba', correo: CORREO_BARBERO }] };
      }
      if (isJornadaLookup(sql)) {
        return { rows: jornada ? [{ hora_inicio: '08:00:00', hora_fin: '18:00:00', pausa_inicio: '12:00:00', pausa_fin: '13:00:00' }] : [] };
      }
      if (/FROM citas\s+WHERE barbero_id = \$1/.test(sql)) {
        return { rows: citasOcupadas.map((c) => ({ ...c, tipo_evento: 'CITA_CLIENTE', notas: null })) };
      }
      if (/^\s*INSERT INTO citas/i.test(sql)) {
        if (errorAlInsertar) throw errorAlInsertar;
        return {
          rows: [{
            id: 'cita-1', fecha: fechaFutura(5), hora_inicio: '10:00:00', hora_fin: '10:30:00',
            cliente_nombre: 'Cliente de Prueba', cliente_correo: 'cliente@example.com',
            token_confirmacion: TOKEN_CONFIRMACION, token_cancelacion: TOKEN_CONFIRMACION,
          }],
        };
      }
      return { rows: [] };
    });
  }

  const reservar = (fecha: string, hora_inicio: string) =>
    llamar(PublicController.reservarCita, {
      params: { slug: SLUG },
      body: {
        servicio_id: 'servicio-1',
        barbero_id: OTHER_USER_ID,
        fecha,
        hora_inicio,
        cliente_nombre: 'Cliente de Prueba',
        cliente_telefono: '3000000000',
        cliente_correo: 'cliente@example.com',
      },
    });

  const inserto = () => queries.some((q) => /^\s*INSERT INTO citas/i.test(q.sql));

  it('rechaza fechas pasadas', async () => {
    mockReserva();
    const { status } = await reservar(fechaFutura(-1), '10:00');
    assert.equal(status, 400);
    assert.equal(inserto(), false);
  });

  it('rechaza fechas a más de 90 días', async () => {
    mockReserva();
    const { status } = await reservar(fechaFutura(120), '10:00');
    assert.equal(status, 400);
    assert.equal(inserto(), false);
  });

  it('rechaza fechas que no existen', async () => {
    mockReserva();
    const { status } = await reservar('2027-02-31', '10:00');
    assert.equal(status, 400);
  });

  it('rechaza horas fuera de la jornada o dentro de la pausa', async () => {
    for (const hora of ['06:00', '18:00', '12:00', '12:30', '10:15']) {
      mockReserva();
      const { status } = await reservar(fechaFutura(5), hora);
      assert.equal(status, 409, `la hora ${hora} no debería poder reservarse`);
      assert.equal(inserto(), false);
    }
  });

  it('rechaza un turno que ya está ocupado', async () => {
    mockReserva({ citasOcupadas: [{ hora_inicio: '09:45:00', hora_fin: '10:15:00' }] });
    const { status } = await reservar(fechaFutura(5), '10:00');
    assert.equal(status, 409);
    assert.equal(inserto(), false);
  });

  it('rechaza si el barbero no trabaja ese día', async () => {
    mockReserva({ jornada: false });
    const { status } = await reservar(fechaFutura(5), '10:00');
    assert.equal(status, 409);
  });

  it('reserva un turno libre dentro de una transacción con la agenda bloqueada', async () => {
    mockReserva();
    const { status } = await reservar(fechaFutura(5), '10:00');
    assert.equal(status, 201);

    const orden = queries.map((q) => q.sql.trim().split(/\s+/).slice(0, 2).join(' '));
    const iBegin = orden.indexOf('BEGIN');
    const iLock = queries.findIndex((q) => q.sql.includes('pg_advisory_xact_lock'));
    const iInsert = queries.findIndex((q) => /^\s*INSERT INTO citas/i.test(q.sql));
    const iCommit = orden.indexOf('COMMIT');
    assert.ok(iBegin >= 0 && iBegin < iLock && iLock < iInsert && iInsert < iCommit, 'BEGIN → bloqueo → INSERT → COMMIT');

    const insert = queries[iInsert];
    assert.equal(insert.params[4], '10:00:00');
    assert.equal(insert.params[5], '10:30:00');
  });

  it('si la base rechaza la cita por solape responde 409 y deshace la transacción', async () => {
    mockReserva({ errorAlInsertar: Object.assign(new Error('conflicting key value'), { code: '23P01' }) });
    const { status } = await reservar(fechaFutura(5), '10:00');
    assert.equal(status, 409);
    assert.ok(queries.some((q) => q.sql.trim() === 'ROLLBACK'));
    assert.equal(queries.some((q) => q.sql.trim() === 'COMMIT'), false);
  });
});

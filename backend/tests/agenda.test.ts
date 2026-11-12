import { OTHER_USER_ID, TENANT_ID, USER_ID, fechaFutura, isJornadaLookup, mockDb, queries } from './helpers';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Request, Response } from 'express';
import {
  ahoraEnBogota,
  calcularDisponibilidad,
  diasSemanaPara,
  esFechaValida,
} from '../src/services/agenda.service';
import { googleCalendarService } from '../src/services/googleCalendar.service';
import { CitaController } from '../src/controllers/cita.controller';
import { BarberoController } from '../src/controllers/barbero.controller';
import { NegocioController } from '../src/controllers/negocio.controller';

// Google Calendar simulado
(googleCalendarService as unknown as { syncCita: unknown }).syncCita = async () => ({
  success: true,
  googleEventId: null,
});

const OTRO_TENANT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function usuario(rol: string, sub = USER_ID) {
  return { sub, tenantId: TENANT_ID, rol, idRol: rol === 'OWNER' ? 2 : 3, nombre: 'Prueba', correo: 'p@example.com' };
}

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
    handler({ headers: {}, query: {}, params: {}, body: {}, ...req } as Request, res as unknown as Response).catch(reject);
  });
}

const escrituras = () => queries.filter((q) => /^\s*(INSERT|UPDATE|DELETE)/i.test(q.sql));

describe('fechas en hora de Bogotá', () => {
  it('a las 8:30 pm de Colombia sigue siendo el mismo día (en UTC ya es el siguiente)', () => {
    const ahora = ahoraEnBogota(new Date('2026-11-12T01:30:00Z'));
    assert.deepEqual(ahora, { fecha: '2026-11-11', minutos: 20 * 60 + 30 });
  });

  it('valida fechas reales', () => {
    assert.equal(esFechaValida('2026-11-12'), true);
    assert.equal(esFechaValida('2027-02-29'), false);
    assert.equal(esFechaValida('2026-13-01'), false);
    assert.equal(esFechaValida('12/11/2026'), false);
  });

  it('el domingo coincide con dia_semana 0 o 7; los demás días con 1..6', () => {
    assert.deepEqual(diasSemanaPara('2026-11-15'), [0, 7]); // domingo
    assert.deepEqual(diasSemanaPara('2026-11-16'), [1]); // lunes
    assert.deepEqual(diasSemanaPara('2026-11-21'), [6]); // sábado
  });
});

describe('cálculo de horas libres', () => {
  it('respeta jornada, pausa, citas y bloqueos', async () => {
    mockDb((sql) => {
      if (isJornadaLookup(sql)) {
        return { rows: [{ hora_inicio: '09:00:00', hora_fin: '13:00:00', pausa_inicio: '11:00:00', pausa_fin: '11:30:00' }] };
      }
      if (/FROM citas\s+WHERE barbero_id/.test(sql)) {
        return { rows: [{ hora_inicio: '09:30:00', hora_fin: '10:00:00', tipo_evento: 'CITA_CLIENTE', notas: null }] };
      }
      if (/pausas_bloqueos_horario/.test(sql)) {
        return { rows: [{ hora_inicio: '12:00:00', hora_fin: '12:30:00', motivo: 'Médico' }] };
      }
      return { rows: [] };
    });

    const { disponibles } = await calcularDisponibilidad({ barberoId: OTHER_USER_ID, fecha: fechaFutura(3), duracion: 30 });
    assert.deepEqual(disponibles, ['09:00', '10:00', '10:30', '11:30', '12:30']);
  });

  it('un servicio largo no cabe al final de la jornada', async () => {
    mockDb((sql) =>
      isJornadaLookup(sql)
        ? { rows: [{ hora_inicio: '09:00:00', hora_fin: '11:00:00', pausa_inicio: null, pausa_fin: null }] }
        : { rows: [] }
    );
    const { disponibles } = await calcularDisponibilidad({ barberoId: OTHER_USER_ID, fecha: fechaFutura(3), duracion: 90 });
    assert.deepEqual(disponibles, ['09:00', '09:30']);
  });
});

describe('agenda interna: crear citas', () => {
  const fecha = fechaFutura(4);

  function mockCrear(opciones: { barberoEnTenant?: boolean; servicioEnTenant?: boolean; ocupado?: boolean } = {}) {
    const { barberoEnTenant = true, servicioEnTenant = true, ocupado = false } = opciones;
    mockDb((sql) => {
      if (/FROM usuarios WHERE id::text = \$1 AND tenant_id = \$2/.test(sql)) {
        return { rows: barberoEnTenant ? [{ id: OTHER_USER_ID }] : [] };
      }
      if (/FROM servicios WHERE id::text = \$1 AND tenant_id = \$2/.test(sql)) {
        return { rows: servicioEnTenant ? [{ duracion_minutos: 45 }] : [] };
      }
      if (/FROM citas\s+WHERE barbero_id/.test(sql)) {
        return { rows: ocupado ? [{ hora_inicio: '10:30:00', hora_fin: '11:00:00', tipo_evento: 'CITA_CLIENTE', notas: null }] : [] };
      }
      if (/^\s*INSERT INTO citas/i.test(sql)) return { rows: [{ id: 'cita-nueva' }] };
      if (/WHERE c\.id = \$1::uuid/.test(sql)) return { rows: [{ id: 'cita-nueva', estado: 'CONFIRMADA' }] };
      return { rows: [] };
    });
  }

  const crear = (rol: string, body: Record<string, unknown>) =>
    llamar(CitaController.create, { user: usuario(rol), tenantId: TENANT_ID, body });

  it('no permite agendar con un barbero de otra barbería', async () => {
    mockCrear({ barberoEnTenant: false });
    const { status } = await crear('OWNER', { barbero_id: OTHER_USER_ID, fecha, hora_inicio: '10:00' });
    assert.equal(status, 400);
    assert.equal(escrituras().length, 0);
    assert.deepEqual(queries[0].params, [OTHER_USER_ID, TENANT_ID]);
  });

  it('no permite usar un servicio de otra barbería', async () => {
    mockCrear({ servicioEnTenant: false });
    const { status } = await crear('OWNER', { barbero_id: OTHER_USER_ID, servicio_id: 'srv', fecha, hora_inicio: '10:00' });
    assert.equal(status, 400);
    assert.equal(escrituras().length, 0);
  });

  it('rechaza una cita que se cruza con otra', async () => {
    mockCrear({ ocupado: true });
    const { status } = await crear('OWNER', { barbero_id: OTHER_USER_ID, servicio_id: 'srv', fecha, hora_inicio: '10:00' });
    assert.equal(status, 409);
    assert.equal(escrituras().length, 0);
  });

  it('calcula la hora de fin con la duración del servicio y guarda dentro de la transacción', async () => {
    mockCrear();
    const { status } = await crear('OWNER', { barbero_id: OTHER_USER_ID, servicio_id: 'srv', fecha, hora_inicio: '10:00' });
    assert.equal(status, 201);
    const insert = escrituras()[0];
    assert.equal(insert.params[4], '10:00:00');
    assert.equal(insert.params[5], '10:45:00');
    assert.ok(queries.some((q) => q.sql.includes('pg_advisory_xact_lock')));
    assert.ok(queries.some((q) => q.sql.trim() === 'COMMIT'));
  });

  it('un barbero siempre agenda en su propia agenda, aunque envíe otro barbero_id', async () => {
    mockCrear();
    await crear('BARBER', { barbero_id: OTHER_USER_ID, fecha, hora_inicio: '10:00' });
    assert.deepEqual(queries[0].params, [USER_ID, TENANT_ID]);
  });

  it('rechaza estados y horas inválidas', async () => {
    mockCrear();
    assert.equal((await crear('OWNER', { barbero_id: OTHER_USER_ID, fecha, hora_inicio: '10:00', estado: 'PAGADA' })).status, 400);
    assert.equal((await crear('OWNER', { barbero_id: OTHER_USER_ID, fecha, hora_inicio: '10:00', hora_fin: '09:00' })).status, 400);
    // 23:45 + 30 minutos por defecto cruza la medianoche
    assert.equal((await crear('OWNER', { barbero_id: OTHER_USER_ID, fecha, hora_inicio: '23:45' })).status, 400);
    assert.equal((await crear('OWNER', { barbero_id: OTHER_USER_ID, fecha: '2026-02-31', hora_inicio: '10:00' })).status, 400);
    assert.equal(escrituras().length, 0);
  });
});

describe('agenda interna: cambiar estado y borrar', () => {
  function mockCitaDe(barberoId: string) {
    mockDb((sql) => {
      if (/WHERE c\.id = \$1::uuid/.test(sql)) {
        return {
          rows: [{
            id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', barbero_id: barberoId, estado: 'CONFIRMADA',
            fecha: fechaFutura(2), hora_inicio: '10:00:00', hora_fin: '10:30:00', tipo_evento: 'CITA_CLIENTE',
          }],
        };
      }
      return { rows: [] };
    });
  }
  const ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  it('un barbero no puede cambiar ni borrar citas de otro barbero', async () => {
    mockCitaDe(OTHER_USER_ID);
    const cambio = await llamar(CitaController.updateEstado, {
      user: usuario('BARBER'), tenantId: TENANT_ID, params: { id: ID }, body: { estado: 'CANCELADA' },
    });
    const borrado = await llamar(CitaController.delete, { user: usuario('BARBER'), tenantId: TENANT_ID, params: { id: ID } });
    assert.equal(cambio.status, 404);
    assert.equal(borrado.status, 404);
    assert.equal(escrituras().length, 0);
  });

  it('rechaza estados desconocidos', async () => {
    mockCitaDe(USER_ID);
    const { status } = await llamar(CitaController.updateEstado, {
      user: usuario('OWNER'), tenantId: TENANT_ID, params: { id: ID }, body: { estado: 'LO_QUE_SEA' },
    });
    assert.equal(status, 400);
  });
});

describe('horarios y bloqueos', () => {
  it('no se puede asignar jornada a un usuario de otra barbería', async () => {
    mockDb(() => ({ rows: [] }));
    const { status } = await llamar(NegocioController.saveHorario, {
      user: usuario('OWNER'), tenantId: TENANT_ID,
      body: { usuario_id: OTHER_USER_ID, dia_semana: 1, hora_inicio: '08:00', hora_fin: '17:00' },
    });
    assert.equal(status, 404);
    assert.equal(escrituras().length, 0, 'tampoco se le cambia la barbería al usuario');
  });

  it('rechaza jornadas con horas invertidas o día inválido', async () => {
    mockDb(() => ({ rows: [{ id: OTHER_USER_ID }] }));
    const req = (body: Record<string, unknown>) =>
      llamar(NegocioController.saveHorario, { user: usuario('OWNER'), tenantId: TENANT_ID, body: { usuario_id: OTHER_USER_ID, ...body } });
    assert.equal((await req({ dia_semana: 1, hora_inicio: '17:00', hora_fin: '08:00' })).status, 400);
    assert.equal((await req({ dia_semana: 9, hora_inicio: '08:00', hora_fin: '17:00' })).status, 400);
    assert.equal(escrituras().length, 0);
  });

  it('un barbero no puede bloquear la agenda de otro barbero', async () => {
    mockDb(() => ({ rows: [{ tenant_id: TENANT_ID }] }));
    const { status } = await llamar(BarberoController.createBloqueoManual, {
      user: usuario('BARBER'), tenantId: TENANT_ID, params: { id: OTHER_USER_ID },
      body: { fecha: fechaFutura(2), hora_inicio: '10:00', hora_fin: '11:00' },
    });
    assert.equal(status, 403);
    assert.equal(escrituras().length, 0);
  });

  it('un dueño no puede bloquear a un barbero de otra barbería', async () => {
    mockDb(() => ({ rows: [{ tenant_id: OTRO_TENANT }] }));
    const { status } = await llamar(BarberoController.createBloqueoManual, {
      user: usuario('OWNER'), tenantId: TENANT_ID, params: { id: OTHER_USER_ID },
      body: { fecha: fechaFutura(2), hora_inicio: '10:00', hora_fin: '11:00' },
    });
    assert.equal(status, 403);
    assert.equal(escrituras().length, 0);
  });

  it('un bloqueo que choca con una cita se rechaza', async () => {
    mockDb((sql) => {
      if (/SELECT tenant_id FROM usuarios/.test(sql)) return { rows: [{ tenant_id: TENANT_ID }] };
      if (/FROM citas\s+WHERE barbero_id/.test(sql)) {
        return { rows: [{ hora_inicio: '10:30:00', hora_fin: '11:00:00', tipo_evento: 'CITA_CLIENTE', notas: null }] };
      }
      return { rows: [] };
    });
    const { status } = await llamar(BarberoController.createBloqueoManual, {
      user: usuario('OWNER'), tenantId: TENANT_ID, params: { id: OTHER_USER_ID },
      body: { fecha: fechaFutura(2), hora_inicio: '10:00', hora_fin: '11:00' },
    });
    assert.equal(status, 409);
    assert.equal(escrituras().length, 0);
  });
});

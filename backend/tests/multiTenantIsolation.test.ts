import assert from 'node:assert/strict';
import { pool } from '../src/config/db';
import { ServicioModel } from '../src/models/servicio.model';
import { NegocioModel } from '../src/models/negocio.model';
import { CitaModel } from '../src/models/cita.model';
import { SeguridadModel } from '../src/models/seguridad.model';
import { tenantContext } from '../src/middlewares/auth.middleware';

async function runMultiTenantIsolationSuite() {
  console.log('🔒 Iniciando auditoría y prueba de Aislamiento Multi-Tenant en BarberFlow...\n');

  const suffix = Date.now().toString(36);
  let tenantAId = '';
  let tenantBId = '';
  let userAId = '';
  let userBId = '';
  let servicioAId = '';
  let servicioBId = '';
  let horarioAId = '';
  let horarioBId = '';
  let citaAId = '';
  let citaBId = '';

  try {
    // 1. Crear dos Barberías (Tenants) independientes
    const { rows: tARows } = await pool.query(
      `INSERT INTO tenants (nombre_comercial, slug_url, direccion, telefono, estado_cuenta)
       VALUES ($1, $2, 'Calle 10 #10-10', '3001112233', 'ACTIVO')
       RETURNING id`,
      [`Barbería Alpha Test ${suffix}`, `alpha-test-${suffix}`]
    );
    tenantAId = tARows[0].id;

    const { rows: tBRows } = await pool.query(
      `INSERT INTO tenants (nombre_comercial, slug_url, direccion, telefono, estado_cuenta)
       VALUES ($1, $2, 'Carrera 20 #20-20', '3004445566', 'ACTIVO')
       RETURNING id`,
      [`Barbería Beta Test ${suffix}`, `beta-test-${suffix}`]
    );
    tenantBId = tBRows[0].id;

    assert.notEqual(tenantAId, tenantBId, 'Los dos tenants deben tener UUIDs distintos');
    console.log(`✅ [1/6] Tenants aislados creados: Alpha (${tenantAId}) y Beta (${tenantBId})`);

    // 2. Crear dueños/barberos en cada Tenant y verificar aislamiento de usuarios
    const userA = await SeguridadModel.createUsuario({
      nombre: `Owner Alpha ${suffix}`,
      email: `owner.alpha.${suffix}@barberflow.test`,
      password: 'PasswordSegura123!',
      rol: 'OWNER',
      tenant_id: tenantAId,
      estado: 'ACTIVO',
    });
    userAId = userA.id;

    const userB = await SeguridadModel.createUsuario({
      nombre: `Owner Beta ${suffix}`,
      email: `owner.beta.${suffix}@barberflow.test`,
      password: 'PasswordSegura123!',
      rol: 'OWNER',
      tenant_id: tenantBId,
      estado: 'ACTIVO',
    });
    userBId = userB.id;

    const usuariosTenantA = await SeguridadModel.getUsuarios(tenantAId);
    const usuariosTenantB = await SeguridadModel.getUsuarios(tenantBId);

    assert.ok(
      usuariosTenantA.some((u) => u.id === userAId),
      'Tenant A debe ver su propio usuario'
    );
    assert.ok(
      !usuariosTenantA.some((u) => u.id === userBId),
      'Fallo de aislamiento: Tenant A NO puede ver usuarios de Tenant B'
    );
    assert.ok(
      !usuariosTenantB.some((u) => u.id === userAId),
      'Fallo de aislamiento: Tenant B NO puede ver usuarios de Tenant A'
    );

    // Intento de modificación cruzada de usuario (Tenant A intentando editar o borrar usuario de Tenant B)
    const crossUpdateUser = await SeguridadModel.updateUsuario(
      userBId,
      { nombre: 'Hackeado desde A' },
      tenantAId
    );
    assert.equal(
      crossUpdateUser,
      null,
      'Fallo de aislamiento: Tenant A NO debe poder editar un usuario de Tenant B'
    );
    console.log('✅ [2/6] Aislamiento de Usuarios y Barberos verificado (lectura y escritura cruzada bloqueada)');

    // 3. Crear Servicios en cada Tenant y verificar aislamiento estricto
    const srvA = await ServicioModel.create({
      tenant_id: tenantAId,
      nombre: `Corte Exclusivo Alpha ${suffix}`,
      categoria: 'Cortes',
      duracion_minutos: 30,
      precio_referencial: 25000,
    });
    servicioAId = srvA.id;

    const srvB = await ServicioModel.create({
      tenant_id: tenantBId,
      nombre: `Barba Imperial Beta ${suffix}`,
      categoria: 'Barba',
      duracion_minutos: 45,
      precio_referencial: 35000,
    });
    servicioBId = srvB.id;

    const listA = await ServicioModel.findByTenant(tenantAId);
    const listB = await ServicioModel.findByTenant(tenantBId);

    assert.equal(listA.length, 1, 'Tenant A solo debe ver su único servicio');
    assert.equal(listA[0].id, servicioAId, 'El servicio de Tenant A debe coincidir con servicioAId');
    assert.ok(
      !listA.some((s) => s.id === servicioBId),
      'Tenant A jamás debe ver servicios de Tenant B'
    );

    assert.equal(listB.length, 1, 'Tenant B solo debe ver su único servicio');
    assert.equal(listB[0].id, servicioBId, 'El servicio de Tenant B debe coincidir con servicioBId');

    // Intento de actualizar o eliminar servicio ajeno
    const crossUpdateSrv = await ServicioModel.update(
      servicioBId,
      { nombre: 'Intento Cross-Tenant', precio_referencial: 100 },
      tenantAId
    );
    assert.equal(
      crossUpdateSrv,
      null,
      'Tenant A NO puede modificar un servicio perteneciente a Tenant B'
    );

    const crossDeleteSrv = await ServicioModel.delete(servicioBId, tenantAId);
    assert.equal(
      crossDeleteSrv,
      false,
      'Tenant A NO puede eliminar un servicio perteneciente a Tenant B'
    );
    console.log('✅ [3/6] Aislamiento de Catálogo de Servicios verificado (0 fugas entre barberías)');

    // 4. Verificar aislamiento de Horarios y Configuraciones de Negocio
    const horarioA = await NegocioModel.saveHorario(tenantAId, {
      usuario_id: userAId,
      dia_semana: 1,
      hora_inicio: '08:00',
      hora_fin: '18:00',
    });
    horarioAId = horarioA.id;

    const horarioB = await NegocioModel.saveHorario(tenantBId, {
      usuario_id: userBId,
      dia_semana: 2,
      hora_inicio: '09:00',
      hora_fin: '19:00',
    });
    horarioBId = horarioB.id;

    // Intento de asignar un horario en Tenant A a un barbero de Tenant B
    const crossSaveHorario = await NegocioModel.saveHorario(tenantAId, {
      usuario_id: userBId,
      dia_semana: 3,
      hora_inicio: '10:00',
      hora_fin: '14:00',
    });
    assert.equal(
      crossSaveHorario,
      null,
      'Tenant A NO puede crear horarios para un barbero de Tenant B'
    );

    const horariosDeA = await NegocioModel.getHorarios(tenantAId);
    assert.equal(horariosDeA.length, 1, 'Tenant A solo debe recibir sus propios horarios');
    assert.equal(horariosDeA[0].id, horarioAId);

    const crossDeleteHorario = await NegocioModel.deleteHorario(tenantAId, horarioBId);
    assert.equal(
      crossDeleteHorario,
      false,
      'Tenant A NO puede eliminar un horario perteneciente a Tenant B'
    );
    console.log('✅ [4/6] Aislamiento de Horarios y Configuración de Negocio verificado');

    // 5. Verificar aislamiento de Agenda y Citas
    const citaA = await CitaModel.create({
      tenant_id: tenantAId,
      barbero_id: userAId,
      servicio_id: servicioAId,
      fecha: '2026-12-01',
      hora_inicio: '10:00:00',
      hora_fin: '10:30:00',
      cliente_nombre: 'Cliente Alpha',
      cliente_telefono: '573001112233',
      cliente_correo: 'cliente.alpha@test.com',
      estado: 'PENDIENTE',
      tipo_evento: 'CITA_CLIENTE',
    });
    citaAId = citaA.id;

    const citaB = await CitaModel.create({
      tenant_id: tenantBId,
      barbero_id: userBId,
      servicio_id: servicioBId,
      fecha: '2026-12-01',
      hora_inicio: '11:00:00',
      hora_fin: '11:45:00',
      cliente_nombre: 'Cliente Beta',
      cliente_telefono: '573009998877',
      cliente_correo: 'cliente.beta@test.com',
      estado: 'PENDIENTE',
      tipo_evento: 'CITA_CLIENTE',
    });
    citaBId = citaB.id;

    const agendaA = await CitaModel.findByTenant(tenantAId);
    assert.equal(agendaA.length, 1, 'La agenda de Tenant A solo debe retornar citas de Tenant A');
    assert.equal(agendaA[0].id, citaAId);

    const crossReadCita = await CitaModel.findById(citaBId, tenantAId);
    assert.equal(crossReadCita, null, 'Tenant A NO puede leer por ID una cita de Tenant B');

    const crossUpdateCita = await CitaModel.updateEstado(citaBId, 'CONFIRMADA', tenantAId);
    assert.equal(crossUpdateCita, null, 'Tenant A NO puede cambiar el estado de una cita de Tenant B');

    const crossDeleteCita = await CitaModel.delete(citaBId, tenantAId);
    assert.equal(crossDeleteCita, false, 'Tenant A NO puede eliminar una cita de Tenant B');
    console.log('✅ [5/6] Aislamiento de Agenda y Citas verificado');

    // 6. Verificar que el middleware tenantContext neutralice intentos de spoofing en headers, query o body
    const fakeReq: any = {
      user: {
        sub: userAId,
        tenantId: tenantAId,
        rol: 'OWNER',
        idRol: 2,
        nombre: userA.nombre,
        correo: userA.email,
      },
      headers: { 'x-tenant-id': tenantBId },
      query: { tenant_id: tenantBId, tenantId: tenantBId },
      body: { tenant_id: tenantBId, tenantId: tenantBId, nombre: 'Servicio Spoof' },
      params: { tenant_id: tenantBId },
    };
    const fakeRes: any = {
      statusCode: 200,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    };
    let nextCalled = false;
    tenantContext(fakeReq, fakeRes, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true, 'El middleware tenantContext debe continuar para un OWNER con tenant válido');
    assert.equal(
      fakeReq.tenantId,
      tenantAId,
      'req.tenantId debe quedar forzado al tenant del JWT (Tenant A), ignorando el Tenant B inyectado'
    );
    assert.equal(
      fakeReq.body.tenant_id,
      tenantAId,
      'req.body.tenant_id debe ser sobrescrito con el tenant del JWT (Tenant A)'
    );
    assert.equal(
      fakeReq.headers['x-tenant-id'],
      undefined,
      'El header x-tenant-id malicioso debe ser eliminado para roles no SUPERADMIN'
    );
    assert.equal(
      fakeReq.query.tenant_id,
      undefined,
      'El query param tenant_id malicioso debe ser eliminado para roles no SUPERADMIN'
    );
    console.log('✅ [6/6] Blindaje anti-spoofing de tenantContext (headers/body/query/params) verificado');

    console.log('\n🎉 AUDITORÍA MULTI-TENANT SUPERADA AL 100%: Ninguna barbería puede ver ni alterar datos de otra.');
  } finally {
    // Limpieza ordenada de datos de prueba
    if (citaAId || citaBId) {
      await pool.query('DELETE FROM citas WHERE id = ANY($1::uuid[])', [
        [citaAId, citaBId].filter(Boolean),
      ]);
    }
    if (horarioAId || horarioBId) {
      await pool.query('DELETE FROM horarios_barbero WHERE tenant_id = ANY($1::uuid[])', [
        [tenantAId, tenantBId].filter(Boolean),
      ]);
    }
    if (servicioAId || servicioBId) {
      await pool.query('DELETE FROM servicios WHERE id = ANY($1::uuid[])', [
        [servicioAId, servicioBId].filter(Boolean),
      ]);
    }
    if (userAId || userBId) {
      await pool.query('DELETE FROM usuarios WHERE id = ANY($1::uuid[])', [
        [userAId, userBId].filter(Boolean),
      ]);
    }
    if (tenantAId || tenantBId) {
      await pool.query('DELETE FROM categorias_servicio WHERE tenant_id = ANY($1::uuid[])', [
        [tenantAId, tenantBId].filter(Boolean),
      ]);
      await pool.query('DELETE FROM tenants WHERE id = ANY($1::uuid[])', [
        [tenantAId, tenantBId].filter(Boolean),
      ]);
    }
    await pool.end();
  }
}

runMultiTenantIsolationSuite().catch((err) => {
  console.error('❌ Falló la prueba de aislamiento multi-tenant:', err);
  process.exit(1);
});

import assert from 'node:assert/strict';
import http from 'node:http';
import { pool } from '../src/config/db';
import app from '../src/app';
import { SedeModel } from '../src/models/sede.model';
import { AdminModel } from '../src/models/admin.model';
import { SeguridadModel } from '../src/models/seguridad.model';
import { ServicioModel } from '../src/models/servicio.model';
import { CajaModel } from '../src/models/caja.model';
import { signToken } from '../src/utils/jwt';

function obtenerFechaManana(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

// Omitir rate-limiting durante la ejecución de pruebas de estrés y concurrencia
process.env.SKIP_RATE_LIMIT = 'true';
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

interface RequestMetric {
  endpoint: string;
  method: string;
  status: number;
  durationMs: number;
  success: boolean;
  error?: string;
}

function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

function formatBytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

async function runStressAndFranchiseTestSuite() {
  console.log('========================================================================');
  console.log('🚀 INICIANDO SUITE DE PRUEBAS AUTOMATIZADAS SHEARGRID');
  console.log('   - Módulo Franquicias (Multi-Sede End-to-End)');
  console.log('   - Prueba de Estrés y Concurrencia sobre Supabase PostgreSQL (Pooler 6543)');
  console.log('========================================================================\n');

  // Iniciar servidor Express en puerto efímero
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  console.log(`🌐 Servidor de pruebas Express escuchando en: ${baseUrl}\n`);

  const suffix = Date.now().toString(36);
  const slug = `franquicia-stress-${suffix}`;
  let testTenantId = '';
  let ownerUserId = '';
  let barbero1Id = '';
  let barbero2Id = '';
  let servicioId = '';
  let sedePrincipalId = '';
  let sedeNorteId = '';
  let sedeSurId = '';
  let cita1Id = '';
  let cita2Id = '';

  let ownerToken = '';
  const metrics: RequestMetric[] = [];

  try {
    // --------------------------------------------------------------------------
    // SECCIÓN 1: PRUEBA FUNCIONAL END-TO-END DE FRANQUICIA (MULTI-SEDE)
    // --------------------------------------------------------------------------
    console.log('------------------------------------------------------------------------');
    console.log('🏢 [1/3] PRUEBA FUNCIONAL DE FRANQUICIA Y REGLAS MULTI-SEDE');
    console.log('------------------------------------------------------------------------');

    console.log('\n0. Asegurando esquema de Base de Datos para franquicias y sedes...');
    await SedeModel.ensureSchemaReady();
    console.log('   ✅ Esquema verificado en Supabase PostgreSQL.');

    // 1.1 Crear Tenant tipo Franquicia (es_franquicia: true, max_sedes: 3)
    console.log(`\n1.1 Creando Tenant Franquicia con límite max_sedes = 3 (slug: /${slug})...`);
    const tenantCreado = await AdminModel.createTenant({
      nombre_comercial: `Franquicia Barbería Elite ${suffix}`,
      slug_url: slug,
      direccion: 'Avenida El Dorado # 68-90',
      telefono: '3109876543',
      descripcion: 'Tenant multi-sede para prueba automatizada de estrés',
      es_franquicia: true,
      max_sedes: 3,
      estado_cuenta: 'ACTIVO',
    });
    testTenantId = tenantCreado.id;
    assert.ok(testTenantId, 'El tenant de prueba debe tener un UUID asignado');
    console.log(`   ✅ Tenant creado: ${testTenantId}`);

    // 1.2 Validar que automáticamente se creó la primera fila en sedes con es_principal = true
    console.log('\n1.2 Verificando auto-creación de Sede Principal (es_principal = true)...');
    const sedesIniciales = await SedeModel.findByTenant(testTenantId);
    assert.equal(sedesIniciales.length, 1, 'Debe existir exactamente 1 sede tras crear el tenant');
    assert.equal(sedesIniciales[0].es_principal, true, 'La sede inicial debe tener es_principal = true');
    sedePrincipalId = sedesIniciales[0].id;
    console.log(`   ✅ Sede Principal auto-creada: "${sedesIniciales[0].nombre}" (ID: ${sedePrincipalId})`);

    // 1.3 Crear Usuario OWNER y Especialistas de prueba
    console.log('\n1.3 Creando usuario OWNER y 2 Barberos en la franquicia...');
    const ownerUser = await SeguridadModel.createUsuario({
      nombre: `Owner Franquicia ${suffix}`,
      email: `owner.${suffix}@sheargrid-test.com`,
      password: 'PasswordSegura123!',
      rol: 'OWNER',
      tenant_id: testTenantId,
      estado: 'ACTIVO',
    });
    ownerUserId = ownerUser.id;

    // Token JWT firmado para el OWNER del tenant
    ownerToken = signToken({
      sub: ownerUserId,
      tenantId: testTenantId,
      rol: 'OWNER',
      idRol: 2,
      nombre: ownerUser.nombre,
      correo: ownerUser.email,
    });

    const b1 = await SeguridadModel.createUsuario({
      nombre: `Carlos Barbero Sede1 ${suffix}`,
      email: `barbero1.${suffix}@sheargrid-test.com`,
      password: 'PasswordSegura123!',
      rol: 'BARBER',
      tenant_id: testTenantId,
      estado: 'ACTIVO',
    });
    barbero1Id = b1.id;

    const b2 = await SeguridadModel.createUsuario({
      nombre: `Mateo Barbero Sede2 ${suffix}`,
      email: `barbero2.${suffix}@sheargrid-test.com`,
      password: 'PasswordSegura123!',
      rol: 'BARBER',
      tenant_id: testTenantId,
      estado: 'ACTIVO',
    });
    barbero2Id = b2.id;
    console.log(`   ✅ Usuarios creados: Owner (${ownerUserId}), Barbero 1 (${barbero1Id}), Barbero 2 (${barbero2Id})`);

    // 1.4 Crear servicio y horarios para disponibilidad
    console.log('\n1.4 Configurando Servicio y Horarios laborales...');
    const srv = await ServicioModel.create({
      tenant_id: testTenantId,
      nombre: 'Corte Ejecutivo & Barba',
      duracion_minutos: 30,
      precio_referencial: 35000,
      categoria: 'Cortes',
      popular: true,
    });
    servicioId = srv.id;

    // Horarios para todos los días de la semana (0 a 6) de 08:00 a 20:00
    for (let dia = 0; dia <= 6; dia++) {
      await pool.query(
        `INSERT INTO horarios_barbero (tenant_id, usuario_id, dia_semana, hora_inicio, hora_fin)
         VALUES ($1, $2, $3, '08:00:00', '20:00:00'),
                ($1, $4, $3, '08:00:00', '20:00:00')`,
        [testTenantId, barbero1Id, dia, barbero2Id]
      );
    }
    console.log(`   ✅ Servicio "${srv.nombre}" ($35.000 COP) y horarios 08:00 - 20:00 configurados.`);

    // 1.5 Registrar 2 sedes adicionales vía API POST /api/v1/negocio/sedes
    console.log('\n1.5 Registrando Sede 2 ("Sede Norte") y Sede 3 ("Sede Sur")...');
    const resSede2 = await fetch(`${baseUrl}/api/v1/negocio/sedes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        nombre: 'Sede Norte - Unicentro',
        direccion: 'Calle 127 # 15-02',
        telefono: '3201112233',
        ciudad: 'Bogotá',
        es_principal: false,
        estado: 'ACTIVO',
      }),
    });
    const jsonSede2 = await resSede2.json();
    assert.equal(resSede2.status, 201, `Error al crear Sede 2: ${JSON.stringify(jsonSede2)}`);
    sedeNorteId = jsonSede2.data.id;
    console.log(`   ✅ Sede 2 creada exitosamente: "${jsonSede2.data.nombre}" (${sedeNorteId})`);

    const resSede3 = await fetch(`${baseUrl}/api/v1/negocio/sedes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        nombre: 'Sede Sur - Plaza de las Américas',
        direccion: 'Carrera 71D # 6-94',
        telefono: '3204445566',
        ciudad: 'Bogotá',
        es_principal: false,
        estado: 'ACTIVO',
      }),
    });
    const jsonSede3 = await resSede3.json();
    assert.equal(resSede3.status, 201, `Error al crear Sede 3: ${JSON.stringify(jsonSede3)}`);
    sedeSurId = jsonSede3.data.id;
    console.log(`   ✅ Sede 3 creada exitosamente: "${jsonSede3.data.nombre}" (${sedeSurId})`);

    // 1.6 Validar que intentar crear una 4ta sede es rechazado por exceder max_sedes (3)
    console.log('\n1.6 Intentando registrar 4ta Sede (superando max_sedes = 3)...');
    const resSede4 = await fetch(`${baseUrl}/api/v1/negocio/sedes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        nombre: 'Sede Occidente - Salitre',
        direccion: 'Avenida La Esperanza # 69-55',
        ciudad: 'Bogotá',
        es_principal: false,
        estado: 'ACTIVO',
      }),
    });
    const jsonSede4 = await resSede4.json();
    assert.equal(resSede4.status, 400, 'La 4ta sede debe ser rechazada con código 400');
    assert.match(jsonSede4.message, /límite.*permitid/i, 'El mensaje debe indicar exceso de sedes permitidas');
    console.log(`   ✅ Validación de cupo exitosa: El backend bloqueó la 4ta sede con mensaje: "${jsonSede4.message}"`);

    // 1.7 Consultar endpoints públicos y verificar que retornan las 3 sedes activas
    console.log('\n1.7 Consultando endpoints públicos por slug (/api/v1/public/:slug)...');
    const resPublicSedes = await fetch(`${baseUrl}/api/v1/public/${slug}/sedes`);
    const jsonPublicSedes = await resPublicSedes.json();
    assert.equal(resPublicSedes.status, 200);
    assert.equal(jsonPublicSedes.data.length, 3, 'El endpoint público debe retornar exactamente 3 sedes');
    console.log(`   ✅ Endpoint /public/${slug}/sedes retornó 3 sedes activas:`);
    jsonPublicSedes.data.forEach((s: any) => {
      console.log(`      - ${s.nombre} (Principal: ${s.es_principal}) [${s.direccion || 'Sin dir'}]`);
    });

    const resPublicCat = await fetch(`${baseUrl}/api/v1/public/${slug}`);
    const jsonPublicCat = await resPublicCat.json();
    assert.equal(resPublicCat.status, 200);
    assert.equal(jsonPublicCat.data.sedes?.length, 3, 'El catálogo público debe incluir las 3 sedes');
    console.log(`   ✅ Catálogo público /public/${slug} validado con las 3 sedes integradas.`);

    // 1.8 Agendar citas en distintas sedes para el mismo horario y validar aislamiento
    console.log('\n1.8 Verificando reservas simultáneas en distintas sedes y prevención de colisión...');
    const fechaReserva = obtenerFechaManana();
    const horaReserva = '10:00';

    // Cita 1: Sede Principal con Barbero 1 a las 10:00
    const resCita1 = await fetch(`${baseUrl}/api/v1/public/${slug}/reservar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        servicio_id: servicioId,
        barbero_id: barbero1Id,
        sede_id: sedePrincipalId,
        fecha: fechaReserva,
        hora_inicio: horaReserva,
        cliente_nombre: 'Alejandro Morales',
        cliente_telefono: '573001234567',
        cliente_correo: 'alejandro.morales@test.com',
      }),
    });
    const jsonCita1 = await resCita1.json();
    assert.equal(resCita1.status, 201, `Error al reservar Cita 1: ${JSON.stringify(jsonCita1)}`);
    cita1Id = jsonCita1.data.id;
    console.log(`   ✅ Cita 1 registrada en Sede Principal (10:00 hrs) con ID: ${cita1Id}`);

    // Cita 2: Sede Norte con Barbero 2 a las 10:00 (Misma hora, distinta sede y barbero -> NO colisiona)
    const resCita2 = await fetch(`${baseUrl}/api/v1/public/${slug}/reservar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        servicio_id: servicioId,
        barbero_id: barbero2Id,
        sede_id: sedeNorteId,
        fecha: fechaReserva,
        hora_inicio: horaReserva,
        cliente_nombre: 'Beatriz Gómez',
        cliente_telefono: '573109876543',
        cliente_correo: 'beatriz.gomez@test.com',
      }),
    });
    const jsonCita2 = await resCita2.json();
    assert.equal(resCita2.status, 201, `Error al reservar Cita 2: ${JSON.stringify(jsonCita2)}`);
    cita2Id = jsonCita2.data.id;
    console.log(`   ✅ Cita 2 registrada en Sede Norte para el MISMO horario (10:00 hrs) con ID: ${cita2Id}`);

    // Cita 3 (Conflicto): Intento de cita duplicada con Barbero 1 a las 10:00 en la misma fecha -> DEBE RECHAZARSE (409)
    const resCitaColision = await fetch(`${baseUrl}/api/v1/public/${slug}/reservar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        servicio_id: servicioId,
        barbero_id: barbero1Id,
        sede_id: sedePrincipalId,
        fecha: fechaReserva,
        hora_inicio: horaReserva,
        cliente_nombre: 'Intruso Horario Duplicado',
        cliente_telefono: '573111223344',
        cliente_correo: 'intruso@test.com',
      }),
    });
    const jsonCitaColision = await resCitaColision.json();
    assert.equal(resCitaColision.status, 409, 'Debe rechazar cita duplicada con código 409 Conflict');
    console.log(`   ✅ Bloqueo de colisión validado (409 Conflict): "${jsonCitaColision.message}"`);

    // 1.9 Marcar Cita 1 como COMPLETADA y verificar generación idempotente en transacciones_caja
    console.log('\n1.9 Marcando Cita 1 como COMPLETADA y verificando Flujo de Caja...');
    const resCompletar1 = await fetch(`${baseUrl}/api/v1/citas/${cita1Id}/estado`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        estado: 'COMPLETADA',
        monto_total: 35000,
        metodo_pago: 'NEQUI',
        notas: 'Cobro verificado en sede principal',
      }),
    });
    const jsonCompletar1 = await resCompletar1.json();
    assert.equal(resCompletar1.status, 200, `Error al completar cita: ${JSON.stringify(jsonCompletar1)}`);

    // Consultar transacciones en caja generadas para esta cita
    const txRows1 = await pool.query(
      `SELECT id, tenant_id, sede_id, cita_id, monto_total, metodo_pago, estado
       FROM transacciones_caja
       WHERE cita_id::text = $1::text`,
      [cita1Id]
    );
    assert.equal(txRows1.rows.length, 1, 'Debe generarse exactamente 1 transacción en caja');
    assert.equal(txRows1.rows[0].tenant_id, testTenantId, 'La transacción debe pertenecer al tenant correcto');
    assert.equal(txRows1.rows[0].sede_id, sedePrincipalId, 'La transacción debe asociar el sede_id correcto');
    assert.equal(Number(txRows1.rows[0].monto_total), 35000, 'El monto debe coincidir con $35.000');
    assert.equal(txRows1.rows[0].metodo_pago, 'NEQUI', 'El método de pago debe ser NEQUI');
    console.log(`   ✅ Transacción de Caja generada con éxito (ID: ${txRows1.rows[0].id}, Sede: ${txRows1.rows[0].sede_id})`);

    // Reintento: volver a marcar como COMPLETADA o invocar createTransaccion para validar Idempotencia
    console.log('   Verificando Idempotencia (reintento de cobro sobre la misma cita)...');
    const resCompletarDup = await fetch(`${baseUrl}/api/v1/citas/${cita1Id}/estado`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        estado: 'COMPLETADA',
        monto_total: 35000,
        metodo_pago: 'NEQUI',
      }),
    });
    assert.equal(resCompletarDup.status, 200);

    const txRows2 = await pool.query(
      `SELECT count(*)::int AS total FROM transacciones_caja WHERE cita_id::text = $1::text`,
      [cita1Id]
    );
    assert.equal(txRows2.rows[0].total, 1, 'Idempotencia violada: Se generó transacción duplicada');
    console.log(`   ✅ Idempotencia 100% verificada: Permanece exactamente 1 transacción registrada en caja.`);

    // --------------------------------------------------------------------------
    // SECCIÓN 2: PRUEBA DE ESTRÉS Y CONCURRENCIA SOBRE SUPABASE POSTGRESQL + API
    // --------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------------------');
    console.log('⚡ [2/3] PRUEBA DE ESTRÉS Y CONCURRENCIA (SUPABASE POOLER :6543)');
    console.log('------------------------------------------------------------------------');

    const memInicial = process.memoryUsage();
    console.log(`Memoria inicial proceso Node.js: RSS = ${formatBytes(memInicial.rss)}, HeapUsed = ${formatBytes(memInicial.heapUsed)}`);
    console.log(`Conexiones Pool PostgreSQL: Total = ${pool.totalCount}, Idle = ${pool.idleCount}, Waiting = ${pool.waitingCount}\n`);

    // Helper para medir una petición HTTP
    const benchmarkRequest = async (
      endpoint: string,
      method: 'GET' | 'POST',
      headers: Record<string, string>,
      body?: any
    ): Promise<RequestMetric> => {
      const start = performance.now();
      try {
        const res = await fetch(`${baseUrl}${endpoint}`, {
          method,
          headers,
          body: body ? JSON.stringify(body) : undefined,
        });
        const durationMs = performance.now() - start;
        return {
          endpoint,
          method,
          status: res.status,
          durationMs,
          success: res.ok,
        };
      } catch (err: any) {
        const durationMs = performance.now() - start;
        return {
          endpoint,
          method,
          status: 0,
          durationMs,
          success: false,
          error: err.message,
        };
      }
    };

    // Oleada 1: 50 peticiones simultáneas de consulta pública del catálogo y sedes
    console.log('🌊 Oleada 1: 50 peticiones simultáneas a GET /api/v1/public/:slug...');
    const oleada1Promises = Array.from({ length: 50 }, () =>
      benchmarkRequest(`/api/v1/public/${slug}`, 'GET', {})
    );
    const resultadosOleada1 = await Promise.all(oleada1Promises);
    metrics.push(...resultadosOleada1);
    console.log(`   Completada: 50/50 peticiones respondidas.`);

    // Oleada 2: 50 peticiones simultáneas de consulta de disponibilidad
    console.log('\n🌊 Oleada 2: 50 peticiones simultáneas a GET /api/v1/public/:slug/disponibilidad...');
    const oleada2Promises = Array.from({ length: 50 }, () =>
      benchmarkRequest(
        `/api/v1/public/${slug}/disponibilidad?barbero_id=${barbero1Id}&fecha=${fechaReserva}&duracion_minutos=30`,
        'GET',
        {}
      )
    );
    const resultadosOleada2 = await Promise.all(oleada2Promises);
    metrics.push(...resultadosOleada2);
    console.log(`   Completada: 50/50 peticiones respondidas.`);

    // Oleada 3: 50 peticiones concurrentes de creación de citas en slots únicos
    console.log('\n🌊 Oleada 3: 50 peticiones concurrentes a POST /api/v1/public/:slug/reservar...');
    // Distribuimos en 2 barberos, 3 sedes y diferentes bloques horarios válidos
    const bloquesDisponibles = [
      '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
      '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30'
    ];
    const sedesPool = [sedePrincipalId, sedeNorteId, sedeSurId];
    const barberosPool = [barbero1Id, barbero2Id];

    const oleada3Promises = Array.from({ length: 50 }, (_, i) => {
      const hora = bloquesDisponibles[i % bloquesDisponibles.length];
      const barbero = barberosPool[i % barberosPool.length];
      const sede = sedesPool[i % sedesPool.length];
      return benchmarkRequest(
        `/api/v1/public/${slug}/reservar`,
        'POST',
        { 'Content-Type': 'application/json' },
        {
          servicio_id: servicioId,
          barbero_id: barbero,
          sede_id: sede,
          fecha: fechaReserva,
          hora_inicio: hora,
          cliente_nombre: `Cliente Stress #${i + 1}`,
          cliente_telefono: `57300${String(1000000 + i).slice(-7)}`,
          cliente_correo: `stress.client.${i + 1}.${suffix}@test.com`,
        }
      );
    });

    const resultadosOleada3 = await Promise.all(oleada3Promises);
    metrics.push(...resultadosOleada3);
    console.log(`   Completada: 50/50 peticiones procesadas transaccionalmente.`);

    // --------------------------------------------------------------------------
    // CÁLCULO Y REPORTE DE MÉTRICAS DE ESTRÉS
    // --------------------------------------------------------------------------
    const totalRequests = metrics.length;
    const exitosas = metrics.filter((m) => m.status >= 200 && m.status < 300).length;
    const conflictosEsperados409 = metrics.filter((m) => m.status === 409).length;
    const erroresInesperados = metrics.filter((m) => m.status >= 500 || m.status === 0).length;

    const latencias = metrics.map((m) => m.durationMs);
    const avgLatency = latencias.reduce((a, b) => a + b, 0) / latencias.length;
    const p95Latency = calculatePercentile(latencias, 95);
    const minLatency = Math.min(...latencias);
    const maxLatency = Math.max(...latencias);

    const memFinal = process.memoryUsage();

    console.log('\n========================================================================');
    console.log('📊 REPORTE DE CONCURRENCIA Y MÉTRICAS DE RENDIMIENTO');
    console.log('========================================================================');
    console.log(`Total Peticiones Evaluadas:      ${totalRequests}`);
    console.log(`Respuestas Exitosas (2xx):        ${exitosas} (${((exitosas / totalRequests) * 100).toFixed(1)}%)`);
    console.log(`Conflictos de Solape (409):       ${conflictosEsperados409}`);
    console.log(`Errores Inesperados (5xx / Red):  ${erroresInesperados}`);
    console.log('------------------------------------------------------------------------');
    console.log(`Latencia Mínima:                  ${minLatency.toFixed(2)} ms`);
    console.log(`Latencia Promedio:                ${avgLatency.toFixed(2)} ms`);
    console.log(`Latencia Percentil 95 (P95):      ${p95Latency.toFixed(2)} ms`);
    console.log(`Latencia Máxima:                  ${maxLatency.toFixed(2)} ms`);
    console.log('------------------------------------------------------------------------');
    console.log('Salud de Conexiones Supabase PostgreSQL (:6543):');
    console.log(` - Clientes Totales del Pool:     ${pool.totalCount}`);
    console.log(` - Clientes Ociosos (Idle):       ${pool.idleCount}`);
    console.log(` - Clientes en Espera (Waiting):  ${pool.waitingCount}`);
    console.log('Consumo de Memoria Node.js:');
    console.log(` - RSS Final:                     ${formatBytes(memFinal.rss)} (Límite Render: 512.00 MB)`);
    console.log(` - Heap Usado:                    ${formatBytes(memFinal.heapUsed)}`);
    console.log(` - Heap Total:                    ${formatBytes(memFinal.heapTotal)}`);
    console.log('========================================================================\n');

    assert.equal(erroresInesperados, 0, 'No debe haber errores 5xx de servidor ni caídas de pool en Supabase');
    assert.ok(memFinal.rss < 400 * 1024 * 1024, 'El consumo de RAM debe permanecer ampliamente bajo el límite de 512 MB');

    console.log('🎉 TODAS LAS PRUEBAS FUNCIONALES Y DE CONCURRENCIA FINALIZARON EXITOSAMENTE.');
  } finally {
    // --------------------------------------------------------------------------
    // SECCIÓN 3: LIMPIEZA AUTOMÁTICA (CLEANUP)
    // --------------------------------------------------------------------------
    console.log('\n------------------------------------------------------------------------');
    console.log('🧹 [3/3] LIMPIEZA AUTOMÁTICA DE REGISTROS DE PRUEBA EN SUPABASE');
    console.log('------------------------------------------------------------------------');
    if (testTenantId) {
      try {
        console.log(`Eliminando registros vinculados al Tenant ${testTenantId}...`);
        await pool.query('DELETE FROM transacciones_caja WHERE tenant_id = $1', [testTenantId]);
        await pool.query('DELETE FROM citas WHERE tenant_id = $1', [testTenantId]);
        await pool.query('DELETE FROM horarios_barbero WHERE tenant_id = $1', [testTenantId]);
        await pool.query('DELETE FROM servicios WHERE tenant_id = $1', [testTenantId]);
        await pool.query('DELETE FROM sedes WHERE tenant_id = $1', [testTenantId]);
        await pool.query('DELETE FROM usuarios WHERE tenant_id = $1', [testTenantId]);
        await pool.query('DELETE FROM tenants WHERE id = $1', [testTenantId]);
        console.log('✅ Base de datos de Supabase PostgreSQL restaurada y completamente limpia.');
      } catch (cleanupErr) {
        console.error('⚠️ Error durante la limpieza de datos de prueba:', cleanupErr);
      }
    }

    server.close();
    await pool.end();
    console.log('🔒 Servidor local y Pool de PostgreSQL cerrados ordenadamente.');
  }
}

runStressAndFranchiseTestSuite().catch((err) => {
  console.error('\n❌ ERROR FATAL EN LA SUITE DE PRUEBAS:', err);
  process.exit(1);
});

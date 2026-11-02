import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/backend/db';
import { citas as tablaCitas, servicios, tenants, usuarios } from '@/backend/db/schema';
import { obtenerSesionActual } from '@/backend/auth/session';
import { GestorAgenda, type CitaAgendaFila, type ServicioOpcion } from '@/frontend/components/agenda/gestor-agenda';

export const dynamic = 'force-dynamic';

export default async function PaginaAgenda() {
  const sesion = await obtenerSesionActual();

  let citas: CitaAgendaFila[] = [];
  let listaServicios: ServicioOpcion[] = [];
  let barberoNombre = 'Barbero';
  let barberiaNombre = 'Mi Barbería';

  if (sesion?.tenantId) {
    // 1. Obtener datos del barbero y del tenant
    const [u] = await db
      .select({ nombreCompleto: usuarios.nombreCompleto })
      .from(usuarios)
      .where(eq(usuarios.id, sesion.id))
      .limit(1);

    const [t] = await db
      .select({ nombreComercial: tenants.nombreComercial })
      .from(tenants)
      .where(eq(tenants.id, sesion.tenantId))
      .limit(1);

    if (u) barberoNombre = u.nombreCompleto;
    if (t) barberiaNombre = t.nombreComercial;

    // 2. Cargar citas asignadas al barbero (o del tenant si es dueño)
    const condicionCitas =
      sesion.rol === 'BARBER'
        ? and(
            eq(tablaCitas.tenantId, sesion.tenantId),
            eq(tablaCitas.barberoId, sesion.id),
          )
        : eq(tablaCitas.tenantId, sesion.tenantId);

    const filasCitas = await db
      .select({
        id: tablaCitas.id,
        fecha: tablaCitas.fecha,
        horaInicio: tablaCitas.horaInicio,
        horaFin: tablaCitas.horaFin,
        estado: tablaCitas.estado,
        clienteNombre: tablaCitas.clienteNombre,
        clienteTelefono: tablaCitas.clienteTelefono,
        clienteCorreo: tablaCitas.clienteCorreo,
        tokenCancelacion: tablaCitas.tokenCancelacion,
      })
      .from(tablaCitas)
      .where(condicionCitas)
      .orderBy(asc(tablaCitas.horaInicio));

    citas = filasCitas.map((c) => ({
      ...c,
      horaInicio: c.horaInicio.slice(0, 5),
      horaFin: c.horaFin.slice(0, 5),
    }));

    // 3. Cargar servicios disponibles para el formulario de agendamiento
    const filasServicios = await db
      .select({
        id: servicios.id,
        nombre: servicios.nombre,
        duracionMinutos: servicios.duracionMinutos,
        precioReferencial: servicios.precioReferencial,
      })
      .from(servicios)
      .where(eq(servicios.tenantId, sesion.tenantId))
      .orderBy(asc(servicios.nombre));

    listaServicios = filasServicios.map((s) => ({
      id: s.id,
      nombre: s.nombre,
      duracionMinutos: s.duracionMinutos,
      precioReferencial: Number(s.precioReferencial),
    }));
  }

  return (
    <>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: '#38bdf8',
              background: 'rgba(56, 189, 248, 0.1)',
              padding: '0.2rem 0.6rem',
              borderRadius: '9999px',
              border: '1px solid rgba(56, 189, 248, 0.3)',
            }}
          >
            Operativa & Google Calendar
          </span>
          <span style={{ color: 'var(--texto-apagado)', fontSize: '0.85rem' }}>• {barberiaNombre}</span>
        </div>
        <h1 style={{ margin: 0, fontSize: '2.25rem', fontWeight: 900, letterSpacing: '-0.02em' }}>
          Agenda del Barbero
        </h1>
        <p style={{ color: 'var(--texto-suave)', margin: '0.35rem 0 0 0', fontSize: '1rem' }}>
          Agenda a clientes directos, bloquea descansos y sincroniza cada turno en Google Calendar.
        </p>
      </div>

      <GestorAgenda
        citasIniciales={citas}
        serviciosDisponibles={listaServicios}
        barberoNombre={barberoNombre}
        barberiaNombre={barberiaNombre}
        rolUsuario={sesion?.rol ?? 'BARBER'}
      />
    </>
  );
}

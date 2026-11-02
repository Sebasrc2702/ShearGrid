import { Tarjeta } from '@/frontend/components/ui/tarjeta';
import { obtenerSesionActual } from '@/backend/auth/session';
import {
  obtenerMetricasSaaS,
  obtenerUsuariosSaaS,
} from '@/backend/services/usuarios.service';

export const dynamic = 'force-dynamic';

export default async function PaginaDashboardAdmin() {
  const sesion = await obtenerSesionActual();
  const [metricas, usuarios] = await Promise.all([
    obtenerMetricasSaaS(),
    obtenerUsuariosSaaS(),
  ]);

  return (
    <>
      <div style={{ marginBottom: '2rem' }}>
        <span
          style={{
            display: 'inline-block',
            background: '#ef4444',
            color: '#ffffff',
            fontSize: '0.75rem',
            fontWeight: 700,
            padding: '0.2rem 0.6rem',
            borderRadius: '9999px',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: '0.5rem',
          }}
        >
          Superadmin Global
        </span>
        <h1 style={{ margin: 0, fontSize: '2rem' }}>Monitoreo de Usuarios y Plataforma</h1>
        <p style={{ color: 'var(--texto-suave)', margin: '0.35rem 0 0 0' }}>
          Consultas en vivo a la base de datos Supabase sobre la actividad de usuarios y barberías.
        </p>
      </div>

      {/* Tarjetas de Métricas Generales */}
      <div className="rejilla" style={{ marginBottom: '2.5rem' }}>
        <div className="tarjeta">
          <div style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
            Total de Usuarios
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--acento)' }}>
            {metricas.totalUsuarios}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', marginTop: '0.5rem', display: 'flex', gap: '0.75rem' }}>
            <span>Admin: <strong>{metricas.totalSuperadmins}</strong></span>
            <span>Dueños: <strong>{metricas.totalDuenos}</strong></span>
            <span>Barberos: <strong>{metricas.totalBarberos}</strong></span>
          </div>
        </div>

        <div className="tarjeta">
          <div style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
            Barberías (Tenants)
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#38bdf8' }}>
            {metricas.totalTenants}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', marginTop: '0.5rem', display: 'flex', gap: '0.75rem' }}>
            <span>Activas: <strong style={{ color: '#4ade80' }}>{metricas.tenantsActivos}</strong></span>
            <span>Pausadas: <strong style={{ color: '#facc15' }}>{metricas.tenantsPausados}</strong></span>
            <span>Suspendidas: <strong style={{ color: '#f87171' }}>{metricas.tenantsSuspendidos}</strong></span>
          </div>
        </div>

        <div className="tarjeta">
          <div style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
            Citas y Bloqueos Registrados
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#a78bfa' }}>
            {metricas.totalCitas}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', marginTop: '0.5rem' }}>
            Registros totales en la agenda atómica
          </div>
        </div>
      </div>

      {/* Tabla de Usuarios Registrados en el SaaS */}
      <section className="tarjeta" style={{ padding: '1.5rem', overflowX: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Usuarios del SaaS (Consulta en Vivo)</h2>
            <p style={{ margin: '0.2rem 0 0 0', color: 'var(--texto-suave)', fontSize: '0.875rem' }}>
              Lista de cuentas registradas en Supabase con su rol, tenant asignado y última actividad.
            </p>
          </div>
          <span
            style={{
              fontSize: '0.8rem',
              background: 'rgba(255, 255, 255, 0.05)',
              padding: '0.35rem 0.75rem',
              borderRadius: '6px',
              border: '1px solid var(--borde)',
              color: 'var(--texto-suave)',
            }}
          >
            {usuarios.length} cuentas registradas
          </span>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--borde)', color: 'var(--texto-suave)' }}>
              <th style={{ padding: '0.75rem 0.5rem' }}>Usuario</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>Rol</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>Tenant / Barbería</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>Estado Tenant</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>Última Actividad</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => {
              const badgeRolColor =
                u.rol === 'SUPERADMIN'
                  ? '#ef4444'
                  : u.rol === 'OWNER'
                    ? '#f59e0b'
                    : '#3b82f6';

              const estadoColor =
                u.tenantEstado === 'ACTIVO'
                  ? '#4ade80'
                  : u.tenantEstado === 'PAUSADO'
                    ? '#facc15'
                    : u.tenantEstado === 'SUSPENDIDO'
                      ? '#f87171'
                      : 'var(--texto-suave)';

              return (
                <tr key={u.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <td style={{ padding: '0.85rem 0.5rem' }}>
                    <div style={{ fontWeight: 600 }}>{u.nombreCompleto}</div>
                    <div style={{ color: 'var(--texto-suave)', fontSize: '0.8rem' }}>{u.correo}</div>
                  </td>
                  <td style={{ padding: '0.85rem 0.5rem' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.5rem',
                        borderRadius: '4px',
                        color: badgeRolColor,
                        background: `${badgeRolColor}1a`,
                        border: `1px solid ${badgeRolColor}4d`,
                      }}
                    >
                      {u.rol}
                    </span>
                  </td>
                  <td style={{ padding: '0.85rem 0.5rem' }}>
                    {u.tenantNombre ? (
                      <div>
                        <span>{u.tenantNombre}</span>
                        <div style={{ color: 'var(--texto-suave)', fontSize: '0.75rem' }}>
                          slug: /{u.tenantSlug}
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--texto-suave)', fontStyle: 'italic' }}>
                        Sin tenant (Plataforma Global)
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '0.85rem 0.5rem' }}>
                    {u.tenantEstado ? (
                      <span style={{ color: estadoColor, fontWeight: 600, fontSize: '0.8rem' }}>
                        ● {u.tenantEstado}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--texto-suave)' }}>—</span>
                    )}
                  </td>
                  <td style={{ padding: '0.85rem 0.5rem', color: 'var(--texto-suave)', fontSize: '0.8rem' }}>
                    {new Date(u.updatedAt).toLocaleString('es-CO', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <div
        className="tarjeta"
        style={{ marginTop: '2rem', borderLeft: '4px solid #ef4444', fontSize: '0.875rem' }}
      >
        <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>
          Sesión activa de Superadmin:
        </div>
        <div style={{ color: 'var(--texto-suave)' }}>
          {sesion?.correo} — ID: <code>{sesion?.id}</code>
        </div>
      </div>
    </>
  );
}

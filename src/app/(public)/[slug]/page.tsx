import Link from 'next/link';
import { obtenerCatalogoPublico } from '@/backend/services/catalogo-publico.service';
import { EstadoPortal } from '@/frontend/components/reserva/estado-portal';
import { PortalCatalogoWeibook } from '@/frontend/components/reserva/portal-catalogo';
import { slugSchema } from '@/shared/reserva';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ slug: string }>;
};

const CLASE_ENLACE =
  'inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500 shadow-md';

export default async function PortalBarberia({ params }: Props) {
  const { slug } = await params;
  const slugAnalizado = slugSchema.safeParse(slug);

  if (!slugAnalizado.success) {
    return (
      <EstadoPortal
        titulo="Barbería no encontrada"
        descripcion="La dirección que intentaste abrir no corresponde a un establecimiento registrado."
      >
        <Link href="/" className={CLASE_ENLACE}>
          Volver al inicio
        </Link>
      </EstadoPortal>
    );
  }

  const catalogo = await obtenerCatalogoPublico(slugAnalizado.data);

  if (!catalogo) {
    return (
      <EstadoPortal
        titulo="Barbería no disponible"
        descripcion="La barbería no existe o no está recibiendo reservas en este momento."
      >
        <Link href="/" className={CLASE_ENLACE}>
          Volver al inicio
        </Link>
      </EstadoPortal>
    );
  }

  if (catalogo.servicios.length === 0 || catalogo.barberos.length === 0) {
    return (
      <EstadoPortal
        titulo="Servicios no configurados"
        descripcion={`${catalogo.tenant.nombreComercial} aún está configurando su catálogo de servicios y equipo.`}
      >
        <Link href="/" className={CLASE_ENLACE}>
          Volver al inicio
        </Link>
      </EstadoPortal>
    );
  }

  return <PortalCatalogoWeibook catalogo={catalogo} />;
}

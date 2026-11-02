import { z } from 'zod';

export const GRUPOS_HORARIO = ['MANANA', 'TARDE', 'NOCHE'] as const;
export type GrupoHorario = (typeof GRUPOS_HORARIO)[number];

export const ETIQUETAS_GRUPO: Record<GrupoHorario, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
};

const PATRON_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const PATRON_HORA = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const PATRON_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'El slug es obligatorio.')
  .max(100, 'El slug es demasiado largo.')
  .regex(PATRON_SLUG, 'El slug no tiene un formato válido.');

export const fechaSchema = z
  .string()
  .regex(PATRON_FECHA, 'La fecha no tiene un formato válido.')
  .refine((valor) => {
    const [anio, mes, dia] = valor.split('-').map(Number);
    const fecha = new Date(Date.UTC(anio, mes - 1, dia));

    return (
      fecha.getUTCFullYear() === anio &&
      fecha.getUTCMonth() === mes - 1 &&
      fecha.getUTCDate() === dia
    );
  }, 'La fecha no es válida.');

export const horaSchema = z
  .string()
  .regex(PATRON_HORA, 'La hora no tiene un formato válido.');

export const identificadorSchema = z
  .string()
  .uuid('El identificador no es válido.');

export const clienteNombreSchema = z
  .string()
  .trim()
  .min(2, 'Escribe tu nombre completo.')
  .max(150, 'El nombre es demasiado largo.');

export const clienteTelefonoSchema = z
  .string()
  .trim()
  .min(7, 'Escribe un teléfono de contacto.')
  .max(30, 'El teléfono es demasiado largo.')
  .regex(/^[0-9+() -]+$/, 'El teléfono solo puede incluir números y los signos + ( ) -');

export const clienteCorreoSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'El correo es demasiado largo.')
  .refine(
    (valor) => valor === '' || PATRON_CORREO.test(valor),
    'El correo no tiene un formato válido.',
  )
  .nullish()
  .transform((valor) => (valor && valor.length > 0 ? valor : null));

export const datosClienteReservaSchema = z.object({
  clienteNombre: clienteNombreSchema,
  clienteTelefono: clienteTelefonoSchema,
  clienteCorreo: clienteCorreoSchema,
});

export const consultarDisponibilidadSchema = z.object({
  slug: slugSchema,
  servicioId: identificadorSchema,
  barberoId: identificadorSchema,
  fecha: fechaSchema,
});

export const crearReservaSchema = z
  .object({
    slug: slugSchema,
    servicioId: identificadorSchema,
    barberoId: identificadorSchema,
    fecha: fechaSchema,
    horaInicio: horaSchema,
  })
  .extend(datosClienteReservaSchema.shape);

export type TenantPublico = {
  id: string;
  nombreComercial: string;
  slugUrl: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  direccion: string | null;
  telefono: string | null;
};

export type ServicioPublico = {
  id: string;
  nombre: string;
  duracionMinutos: number;
  precioReferencial: number;
  descripcion?: string | null;
  categoria?: string | null;
  popular?: boolean;
};

export type BarberoPublico = {
  id: string;
  nombreCompleto: string;
  fotoUrl: string | null;
};

export type CatalogoPublico = {
  tenant: TenantPublico;
  servicios: ServicioPublico[];
  barberos: BarberoPublico[];
};

export type SlotDisponibilidad = {
  horaInicio: string;
  horaFin: string;
};

export type GrupoDisponibilidad = {
  grupo: GrupoHorario;
  slots: SlotDisponibilidad[];
};

export type DisponibilidadPublica = {
  fecha: string;
  servicio: ServicioPublico;
  barbero: BarberoPublico;
  duracionMinutos: number;
  grupos: GrupoDisponibilidad[];
};

export type ReservaCreada = {
  id: string;
  tokenCancelacion: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  servicioNombre: string;
  barberoNombre: string;
  clienteNombre: string;
};

export type ResultadoConsultarDisponibilidad =
  | { ok: true; disponibilidad: DisponibilidadPublica }
  | { ok: false; mensaje: string };

export type ResultadoCrearReserva =
  | { ok: true; reserva: ReservaCreada }
  | { ok: false; mensaje: string };

export type ConsultarDisponibilidadInput = z.infer<
  typeof consultarDisponibilidadSchema
>;
export type CrearReservaInput = z.infer<typeof crearReservaSchema>;
export type DatosClienteReserva = z.infer<typeof datosClienteReservaSchema>;

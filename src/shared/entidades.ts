import type { InferInsertModel, InferSelectModel } from 'drizzle-orm';
import type {
  citas,
  horariosBarbero,
  servicios,
  tenants,
  usuarios,
} from '@/backend/db/schema';

export type Tenant = InferSelectModel<typeof tenants>;
export type NuevoTenant = InferInsertModel<typeof tenants>;

export type Usuario = InferSelectModel<typeof usuarios>;
export type NuevoUsuario = InferInsertModel<typeof usuarios>;

export type HorarioBarbero = InferSelectModel<typeof horariosBarbero>;
export type NuevoHorarioBarbero = InferInsertModel<typeof horariosBarbero>;

export type Servicio = InferSelectModel<typeof servicios>;
export type NuevoServicio = InferInsertModel<typeof servicios>;

export type CitaFila = InferSelectModel<typeof citas>;
export type NuevaCita = InferInsertModel<typeof citas>;
export type CitaBloqueoFila = CitaFila;

export type CitaCliente = CitaFila;
export type BloqueoManual = CitaFila;
export type EventoAgenda = CitaFila;

export type CrearCitaClienteDTO = {
  tenantId: string;
  barberoId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  clienteNombre: string;
  clienteTelefono: string;
  clienteCorreo?: string | null;
};

export type CrearBloqueoManualDTO = {
  tenantId: string;
  barberoId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
};

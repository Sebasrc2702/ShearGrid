/**
 * Re-exportación de funciones de Google Calendar y Notificaciones para compatibilidad cliente-servidor
 */
export {
  generarEnlaceGoogleCalendar,
  generarEnlaceGoogleCalendarBarbero,
  generarArchivoICS,
  despacharNotificacionYGoogleCalendar,
  type DatosEventoCita,
  type DatosEventoCita as DatosEventoGoogleCalendar,
  type NotificacionReservaCliente,
} from '@/backend/services/google-calendar.service';

/**
 * Plantilla de correo para el cliente (alias de compatibilidad)
 */
export function generarPlantillaCorreoConfirmacion(params: {
  clienteNombre: string;
  servicioNombre: string;
  barberoNombre: string;
  barberiaNombre: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  enlaceGoogleCalendar: string;
  tokenCancelacion: string;
}): { asunto: string; mensajeTexto: string } {
  const asunto = `Confirmación de tu Cita en ${params.barberiaNombre}`;
  const mensajeTexto = `
Hola ${params.clienteNombre},

Tu cita ha sido confirmada:
- Barbería: ${params.barberiaNombre}
- Barbero: ${params.barberoNombre}
- Servicio: ${params.servicioNombre}
- Fecha: ${params.fecha}
- Hora: ${params.horaInicio} a ${params.horaFin}

📅 Añadir a tu Google Calendar:
${params.enlaceGoogleCalendar}

Código de reserva: ${params.tokenCancelacion}
`;

  return { asunto, mensajeTexto };
}

/**
 * SERVICIO CENTRAL DE INTEGRACIÓN CON GOOGLE CALENDAR Y NOTIFICACIONES
 * 
 * Gestiona:
 * 1. Generación de enlaces directos a Google Calendar (Zero-Auth: no requiere credenciales complejas del usuario)
 * 2. Generación de archivos universales .ics para sincronizar con Google Calendar, Apple Calendar y Outlook
 * 3. Formateo y simulación de despacho de correos electrónicos con botón de sincronización a Google Calendar
 */

export interface DatosEventoCita {
  titulo: string;
  descripcion: string;
  ubicacion: string;
  fecha: string;      // Formato: 'YYYY-MM-DD'
  horaInicio: string; // Formato: 'HH:MM'
  horaFin: string;    // Formato: 'HH:MM'
}

export interface NotificacionReservaCliente {
  clienteNombre: string;
  clienteCorreo: string;
  servicioNombre: string;
  barberoNombre: string;
  barberiaNombre: string;
  barberiaDireccion?: string | null;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  tokenCancelacion: string;
}

/**
 * Convierte fecha y hora (ej. '2026-11-03', '14:30') a formato UTC compacto para Google Calendar
 */
function formatearParaGoogleCalendar(fecha: string, hora: string): string {
  const [año, mes, dia] = fecha.split('-').map(Number);
  const [horas, minutos] = hora.split(':').map(Number);
  const fechaObj = new Date(Date.UTC(año, mes - 1, dia, horas, minutos));
  return fechaObj.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
}

/**
 * 1. Genera el enlace directo para añadir la cita a Google Calendar con 1 solo clic.
 */
export function generarEnlaceGoogleCalendar(evento: DatosEventoCita): string {
  const start = formatearParaGoogleCalendar(evento.fecha, evento.horaInicio);
  const end = formatearParaGoogleCalendar(evento.fecha, evento.horaFin);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: evento.titulo,
    dates: `${start}/${end}`,
    details: evento.descripcion,
    location: evento.ubicacion,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * 2. Genera el enlace de Google Calendar adaptado para la vista y agenda del Barbero.
 */
export function generarEnlaceGoogleCalendarBarbero(params: {
  barberiaNombre: string;
  barberoNombre: string;
  servicioNombre: string;
  duracionMinutos: number;
  precio: number;
  clienteNombre: string;
  clienteTelefono: string;
  clienteCorreo: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  ubicacion: string;
}): string {
  const titulo = `[Cita BarberFlow] ${params.servicioNombre} - ${params.clienteNombre}`;
  const descripcion = `Detalle de la Cita:\n- Barbero: ${params.barberoNombre}\n- Cliente: ${params.clienteNombre}\n- Teléfono: ${params.clienteTelefono}\n- Correo: ${params.clienteCorreo}\n- Servicio: ${params.servicioNombre} (${params.duracionMinutos} min)\n- Precio: $${params.precio.toLocaleString('es-CO')}\n- Establecimiento: ${params.barberiaNombre}`;

  return generarEnlaceGoogleCalendar({
    titulo,
    descripcion,
    ubicacion: params.ubicacion,
    fecha: params.fecha,
    horaInicio: params.horaInicio,
    horaFin: params.horaFin,
  });
}

/**
 * 3. Genera el archivo .ics universal para importar en cualquier aplicación de calendario.
 */
export function generarArchivoICS(evento: DatosEventoCita): string {
  const start = formatearParaGoogleCalendar(evento.fecha, evento.horaInicio);
  const end = formatearParaGoogleCalendar(evento.fecha, evento.horaFin);
  const uid = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}@barberflow.com`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BarberFlow//SaaS Agenda//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${start}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${evento.titulo}`,
    `DESCRIPTION:${evento.descripcion.replace(/\n/g, '\\n')}`,
    `LOCATION:${evento.ubicacion}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

/**
 * 4. Despacha la notificación por correo al cliente con su botón de Google Calendar.
 * En entorno de desarrollo imprime en consola el correo listo para enviar.
 */
export function despacharNotificacionYGoogleCalendar(datos: NotificacionReservaCliente): {
  asunto: string;
  enlaceGoogleCalendar: string;
  mensajeTexto: string;
} {
  const ubicacion = datos.barberiaDireccion ?? datos.barberiaNombre;

  const enlaceGoogleCalendar = generarEnlaceGoogleCalendar({
    titulo: `Cita en ${datos.barberiaNombre}: ${datos.servicioNombre}`,
    descripcion: `Tu cita con ${datos.barberoNombre} en ${datos.barberiaNombre}.\nCódigo para cancelaciones: ${datos.tokenCancelacion}`,
    ubicacion,
    fecha: datos.fecha,
    horaInicio: datos.horaInicio,
    horaFin: datos.horaFin,
  });

  const asunto = `Confirmación de Cita en ${datos.barberiaNombre} - ${datos.fecha} ${datos.horaInicio}`;

  const mensajeTexto = `
============================================================
CORREO DE NOTIFICACIÓN DE RESERVA (BARBERFLOW SAAS)
============================================================
Para: ${datos.clienteCorreo} (${datos.clienteNombre})
Asunto: ${asunto}

¡Hola, ${datos.clienteNombre}!
Tu cita en ${datos.barberiaNombre} ha sido agendada con éxito:

• Servicio: ${datos.servicioNombre}
• Barbero: ${datos.barberoNombre}
• Fecha: ${datos.fecha}
• Horario: ${datos.horaInicio} - ${datos.horaFin}
• Lugar: ${ubicacion}

📅 AGREGAR A TU GOOGLE CALENDAR:
${enlaceGoogleCalendar}

Si necesitas cancelar o reprogramar tu turno, utiliza tu código único:
Código: ${datos.tokenCancelacion}

¡Te esperamos en ${datos.barberiaNombre}!
============================================================
`;

  // Imprimir despacho de correo en la terminal para auditoría y verificación
  console.log(mensajeTexto);

  return {
    asunto,
    enlaceGoogleCalendar,
    mensajeTexto,
  };
}


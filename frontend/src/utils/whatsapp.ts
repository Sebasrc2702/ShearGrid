/** Indicativo que se agrega a los celulares escritos sin código de país (Colombia). */
const INDICATIVO_PAIS = '57';

/**
 * Convierte el teléfono que escribió el cliente al formato internacional que pide WhatsApp
 * (solo dígitos, con indicativo). Devuelve null si no parece un número válido.
 *   "300 123 4567"     -> "573001234567"
 *   "+57 300-123-4567" -> "573001234567"
 *   "+1 (555) 123 4567"-> "15551234567"
 */
export function normalizarTelefonoWhatsApp(telefono: string | null | undefined): string | null {
  if (!telefono) return null;
  const tieneMas = telefono.trim().startsWith('+');
  let digitos = telefono.replace(/\D/g, '');
  if (!digitos) return null;

  // "00" al inicio es otra forma de escribir el "+"
  if (!tieneMas && digitos.startsWith('00')) {
    digitos = digitos.slice(2);
  } else if (!tieneMas && digitos.length === 10 && digitos.startsWith('3')) {
    // Celular colombiano escrito sin indicativo
    digitos = INDICATIVO_PAIS + digitos;
  }

  // Un número internacional completo tiene entre 8 y 15 dígitos
  return digitos.length >= 8 && digitos.length <= 15 ? digitos : null;
}

/** Enlace que abre un chat de WhatsApp con el número y el mensaje ya escrito. */
export function crearEnlaceWhatsApp(telefono: string | null | undefined, mensaje: string): string | null {
  const numero = normalizarTelefonoWhatsApp(telefono);
  if (!numero) return null;
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

/** Mensaje inicial para escribirle a un cliente sobre su cita. */
export function mensajeCita(datos: {
  clienteNombre?: string | null;
  servicioNombre?: string | null;
  fecha?: string | null;
  horaInicio?: string | null;
  negocioNombre?: string | null;
}): string {
  const nombre = datos.clienteNombre?.trim().split(/\s+/)[0] || '';
  const saludo = nombre ? `Hola ${nombre}` : 'Hola';
  const negocio = datos.negocioNombre ? ` de ${datos.negocioNombre}` : '';
  const servicio = datos.servicioNombre ? ` de ${datos.servicioNombre}` : '';
  const cuando = [
    datos.fecha ? ` el ${formatearFecha(datos.fecha)}` : '',
    datos.horaInicio ? ` a las ${datos.horaInicio.slice(0, 5)}` : '',
  ].join('');
  return `${saludo}, te escribimos${negocio} por tu cita${servicio}${cuando}.`;
}

function formatearFecha(fecha: string): string {
  const [y, m, d] = fecha.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return fecha;
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

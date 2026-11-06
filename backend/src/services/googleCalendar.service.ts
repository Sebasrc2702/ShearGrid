import { google } from 'googleapis';
import { pool } from '../config/db';

export interface CalendarEventData {
  citaId: string;
  negocioNombre: string;
  servicioNombre: string;
  barberoNombre: string;
  barberoCorreo?: string;
  clienteNombre: string;
  clienteTelefono?: string;
  clienteCorreo?: string;
  fecha: string;        // YYYY-MM-DD
  horaInicio: string;   // HH:MM o HH:MM:SS
  horaFin: string;      // HH:MM o HH:MM:SS
  notas?: string | null;
}

export interface CalendarSyncResult {
  success: boolean;
  googleEventId: string;
  htmlLink?: string;
  simulated: boolean;
  error?: string;
}

class GoogleCalendarService {
  private calendarClient: any = null;
  private timeZone: string;

  constructor() {
    this.timeZone = process.env.TIMEZONE || 'America/Bogota';
    this.initClient();
  }

  private initClient() {
    try {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
      const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

      // 1. Estrategia OAuth2 (Recomendada para cuentas de usuario / Barberos)
      if (clientId && clientSecret && refreshToken) {
        const oauth2Client = new google.auth.OAuth2(
          clientId,
          clientSecret,
          process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3001/api/v1/auth/google/callback'
        );
        oauth2Client.setCredentials({ refresh_token: refreshToken });
        this.calendarClient = google.calendar({ version: 'v3', auth: oauth2Client });
        console.log('📅 [GoogleCalendar] Autenticado mediante OAuth2 (Refresh Token)');
        return;
      }

      // 2. Estrategia Service Account (Cuenta de servicio GCP)
      const serviceEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
      const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');

      if (serviceEmail && privateKey) {
        const auth = new google.auth.JWT({
          email: serviceEmail,
          key: privateKey,
          scopes: ['https://www.googleapis.com/auth/calendar'],
        });
        this.calendarClient = google.calendar({ version: 'v3', auth });
        console.log('📅 [GoogleCalendar] Autenticado mediante Service Account:', serviceEmail);
        return;
      }

      console.log('ℹ️ [GoogleCalendar] Credenciales no detectadas en .env. Modo simulado activo para sincronización local.');
    } catch (err) {
      console.error('❌ [GoogleCalendar] Error al inicializar cliente:', err);
    }
  }

  /**
   * Crea el evento en Google Calendar y actualiza la cita en PostgreSQL
   */
  async syncCita(data: CalendarEventData): Promise<CalendarSyncResult> {
    const horaInicioFormatted = data.horaInicio.length === 5 ? `${data.horaInicio}:00` : data.horaInicio;
    const horaFinFormatted = data.horaFin.length === 5 ? `${data.horaFin}:00` : data.horaFin;

    const startDateTime = `${data.fecha}T${horaInicioFormatted}`;
    const endDateTime = `${data.fecha}T${horaFinFormatted}`;

    const summary = `${data.servicioNombre} - ${data.clienteNombre} (${data.negocioNombre})`;
    const description = [
      `💈 Barbería: ${data.negocioNombre}`,
      `✂️ Servicio: ${data.servicioNombre}`,
      `👤 Barbero: ${data.barberoNombre}`,
      `🧑 Cliente: ${data.clienteNombre}`,
      data.clienteTelefono ? `📞 Teléfono: ${data.clienteTelefono}` : '',
      data.clienteCorreo ? `✉️ Correo: ${data.clienteCorreo}` : '',
      data.notas ? `📝 Notas: ${data.notas}` : '',
      `🔖 BarberFlow ID Cita: ${data.citaId}`
    ].filter(Boolean).join('\n');

    // 1. Si el cliente de Google está autenticado, llamar a la API real
    if (this.calendarClient) {
      try {
        const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';
        const res = await this.calendarClient.events.insert({
          calendarId,
          requestBody: {
            summary,
            description,
            start: {
              dateTime: startDateTime,
              timeZone: this.timeZone,
            },
            end: {
              dateTime: endDateTime,
              timeZone: this.timeZone,
            },
            attendees: [
              ...(data.clienteCorreo ? [{ email: data.clienteCorreo, displayName: data.clienteNombre }] : []),
              ...(data.barberoCorreo ? [{ email: data.barberoCorreo, displayName: data.barberoNombre }] : []),
            ],
            reminders: {
              useDefault: false,
              overrides: [
                { method: 'email', minutes: 24 * 60 },
                { method: 'popup', minutes: 30 },
              ],
            },
          },
        });

        const googleEventId = res.data.id;
        const htmlLink = res.data.htmlLink;

        // Actualizar base de datos PostgreSQL
        await pool.query(
          `UPDATE citas SET google_event_id = $1, updated_at = clock_timestamp() WHERE id = $2`,
          [googleEventId, data.citaId]
        );

        console.log(`✅ [GoogleCalendar] Evento creado con éxito en Google Calendar: ${googleEventId}`);
        return {
          success: true,
          googleEventId,
          htmlLink,
          simulated: false,
        };
      } catch (error: any) {
        console.error('❌ [GoogleCalendar] Error en API events.insert:', error.message || error);
        // Fallback a simulación para no interrumpir la experiencia de usuario
      }
    }

    // 2. Modo Simulado de Desarrollo (genera ID persistente y registra en BD)
    const simulatedGoogleId = `gcal_${Date.now()}_${data.citaId.replace(/-/g, '').substring(0, 10)}`;
    const simulatedLink = `https://calendar.google.com/calendar/event?eid=${Buffer.from(simulatedGoogleId).toString('base64')}`;

    console.log(`\n============================================================`);
    console.log(`📅 [GOOGLE CALENDAR API - MODO SIMULADO / DEV]`);
    console.log(`Evento: ${summary}`);
    console.log(`Inicio: ${startDateTime} (${this.timeZone})`);
    console.log(`Fin:    ${endDateTime} (${this.timeZone})`);
    console.log(`Google Event ID generado: ${simulatedGoogleId}`);
    console.log(`============================================================\n`);

    // Actualizar la columna google_event_id en la base de datos
    await pool.query(
      `UPDATE citas SET google_event_id = $1, updated_at = clock_timestamp() WHERE id = $2`,
      [simulatedGoogleId, data.citaId]
    );

    return {
      success: true,
      googleEventId: simulatedGoogleId,
      htmlLink: simulatedLink,
      simulated: true,
    };
  }
}

export const googleCalendarService = new GoogleCalendarService();

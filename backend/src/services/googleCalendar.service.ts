import { google } from 'googleapis';
import dotenv from 'dotenv';
import path from 'path';
import { pool } from '../config/db';

export interface CalendarEventData {
  citaId: string;
  negocioNombre: string;
  negocioDireccion?: string;
  servicioNombre: string;
  barberoNombre: string;
  barberoCorreo: string;
  clienteNombre: string;
  clienteTelefono?: string;
  clienteCorreo: string;
  fecha: string;      // YYYY-MM-DD
  horaInicio: string; // HH:MM o HH:MM:SS
  horaFin: string;    // HH:MM o HH:MM:SS
  notas?: string | null;
}

export interface CalendarSyncResult {
  success: boolean;
  googleEventId: string | null;
  htmlLink?: string | null;
}

class GoogleCalendarService {
  private readonly timeZone = 'America/Bogota';

  private reloadEnv(): void {
    dotenv.config({ path: path.resolve(process.cwd(), '.env'), override: true });
    dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env'), override: true });
    dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });
  }

  /**
   * Inicializa el cliente autenticado de Google Calendar API (OAuth2 o Service Account)
   */
  public getCalendarClient() {
    this.reloadEnv();

    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    const refreshToken = process.env.GOOGLE_REFRESH_TOKEN?.trim();

    if (clientId && clientSecret && refreshToken) {
      const oauth2Client = new google.auth.OAuth2(
        clientId,
        clientSecret,
        process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3001/api/v1/auth/google/callback'
      );
      oauth2Client.setCredentials({ refresh_token: refreshToken });
      return google.calendar({ version: 'v3', auth: oauth2Client });
    }

    const serviceEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
    const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (serviceEmail && privateKey) {
      const jwtAuth = new google.auth.JWT({
        email: serviceEmail,
        key: privateKey,
        scopes: ['https://www.googleapis.com/auth/calendar'],
      });
      return google.calendar({ version: 'v3', auth: jwtAuth });
    }

    throw new Error(
      'Credenciales de Google Calendar API no configuradas (defina GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET/GOOGLE_REFRESH_TOKEN o GOOGLE_SERVICE_ACCOUNT_EMAIL/GOOGLE_PRIVATE_KEY en .env).'
    );
  }

  /**
   * Inserta el evento de forma 100% desatendida en Google Calendar (calendar.events.insert)
   * y actualiza google_event_id en la tabla citas de PostgreSQL.
   */
  async syncCita(data: CalendarEventData): Promise<CalendarSyncResult> {
    const horaInicioFormatted =
      data.horaInicio.length === 5 ? `${data.horaInicio}:00` : data.horaInicio;
    const horaFinFormatted =
      data.horaFin.length === 5 ? `${data.horaFin}:00` : data.horaFin;

    // Fechas y horas en formato ISO 8601 con zona horaria America/Bogota (-05:00)
    const startIso = `${data.fecha}T${horaInicioFormatted}-05:00`;
    const endIso = `${data.fecha}T${horaFinFormatted}-05:00`;

    const summary = `Cita: ${data.servicioNombre} - ${data.clienteNombre}`;
    const description = `Barbero: ${data.barberoNombre}\nCliente: ${data.clienteNombre}\nTeléfono: ${data.clienteTelefono || 'No registrado'}\nNotas: ${data.notas || 'Sin notas'}`;

    const calendar = this.getCalendarClient();
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';

    const eventResponse = await calendar.events.insert({
      calendarId,
      sendUpdates: 'all',
      requestBody: {
        summary,
        description,
        location: data.negocioDireccion || undefined,
        start: {
          dateTime: startIso,
          timeZone: this.timeZone,
        },
        end: {
          dateTime: endIso,
          timeZone: this.timeZone,
        },
        attendees: [
          { email: data.barberoCorreo, responseStatus: 'accepted' },
          { email: data.clienteCorreo },
        ],
      },
    });

    const googleEventId = eventResponse.data.id || null;

    if (googleEventId) {
      await pool.query(
        `UPDATE citas
         SET google_event_id = $1,
             updated_at = clock_timestamp()
         WHERE id = $2`,
        [googleEventId, data.citaId]
      );
    }

    return {
      success: true,
      googleEventId,
      htmlLink: eventResponse.data.htmlLink || null,
    };
  }
}

export const googleCalendarService = new GoogleCalendarService();

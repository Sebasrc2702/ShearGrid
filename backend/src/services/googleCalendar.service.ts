import { google } from 'googleapis';
import dotenv from 'dotenv';
import path from 'path';
import { pool } from '../config/db';

export interface CalendarEventData {
  citaId: string;
  barberoId?: string;
  barberoRefreshToken?: string | null;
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

  public reloadEnv(): void {
    dotenv.config({ path: path.resolve(process.cwd(), '.env'), override: true });
    dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env'), override: true });
    dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });
  }

  /**
   * Crea el cliente OAuth2 de Google usando las credenciales del .env
   */
  public createOAuth2Client() {
    this.reloadEnv();

    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    const redirectUri =
      process.env.GOOGLE_REDIRECT_URI?.trim() || 'http://localhost:3001/auth/google/callback';

    if (!clientId || !clientSecret) {
      throw new Error(
        'Faltan las variables GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET en el archivo .env'
      );
    }

    return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  }

  /**
   * Genera la URL de autorización OAuth2 de Google Calendar con access_type=offline y prompt=consent
   */
  public generateAuthUrl(state?: string): string {
    const oauth2Client = this.createOAuth2Client();
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: ['https://www.googleapis.com/auth/calendar'],
      ...(state ? { state } : {}),
    });
  }

  /**
   * Intercambia el código de autorización (code) por los tokens de acceso y refresco de Google
   */
  public async exchangeCodeForTokens(code: string) {
    const oauth2Client = this.createOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    return tokens;
  }

  /**
   * Busca el google_refresh_token del barbero asignado en PostgreSQL
   */
  public async resolveBarberoRefreshToken(
    barberoId?: string,
    barberoCorreo?: string
  ): Promise<string | null> {
    if (barberoId) {
      const { rows } = await pool.query(
        `SELECT google_refresh_token, tenant_id
         FROM public.usuarios
         WHERE id = $1
         LIMIT 1`,
        [barberoId]
      );
      if (rows[0]?.google_refresh_token) {
        return rows[0].google_refresh_token;
      }
      // Fallback opcional: si el barbero aún no vinculó su cuenta pero el OWNER del tenant sí lo hizo
      if (rows[0]?.tenant_id) {
        const { rows: ownerRows } = await pool.query(
          `SELECT google_refresh_token
           FROM public.usuarios
           WHERE tenant_id = $1 AND google_refresh_token IS NOT NULL
           ORDER BY CASE WHEN rol = 'OWNER' THEN 0 ELSE 1 END ASC
           LIMIT 1`,
          [rows[0].tenant_id]
        );
        if (ownerRows[0]?.google_refresh_token) {
          return ownerRows[0].google_refresh_token;
        }
      }
    }

    if (barberoCorreo) {
      const { rows } = await pool.query(
        `SELECT google_refresh_token
         FROM public.usuarios
         WHERE LOWER(correo) = LOWER($1) AND google_refresh_token IS NOT NULL
         LIMIT 1`,
        [barberoCorreo.trim()]
      );
      if (rows[0]?.google_refresh_token) {
        return rows[0].google_refresh_token;
      }
    }

    return null;
  }

  /**
   * Inicializa el cliente autenticado de Google Calendar API usando el refresh_token del barbero
   * (o las credenciales globales de respaldo si aplica).
   */
  public getCalendarClient(barberoRefreshToken?: string | null) {
    this.reloadEnv();

    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    const refreshToken =
      barberoRefreshToken?.trim() || process.env.GOOGLE_REFRESH_TOKEN?.trim() || null;

    if (clientId && clientSecret && refreshToken) {
      const oauth2Client = this.createOAuth2Client();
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
      'El barbero asignado aún no ha conectado su cuenta con Google Calendar (google_refresh_token no disponible).'
    );
  }

  /**
   * Inserta el evento de forma 100% automática en el calendario principal del barbero asignado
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
    const description = [
      `Barbería: ${data.negocioNombre}`,
      `Barbero: ${data.barberoNombre}`,
      `Servicio: ${data.servicioNombre}`,
      `Cliente: ${data.clienteNombre}`,
      `Teléfono: ${data.clienteTelefono || 'No registrado'}`,
      `Correo Cliente: ${data.clienteCorreo || 'No registrado'}`,
      `Notas: ${data.notas || 'Sin notas'}`,
    ].join('\n');

    const resolvedRefreshToken =
      data.barberoRefreshToken ||
      (await this.resolveBarberoRefreshToken(data.barberoId, data.barberoCorreo));

    const calendar = this.getCalendarClient(resolvedRefreshToken);
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';

    const attendees: { email: string; responseStatus?: string }[] = [];
    if (data.barberoCorreo) {
      attendees.push({ email: data.barberoCorreo, responseStatus: 'accepted' });
    }
    if (data.clienteCorreo) {
      attendees.push({ email: data.clienteCorreo });
    }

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
        ...(attendees.length > 0 ? { attendees } : {}),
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

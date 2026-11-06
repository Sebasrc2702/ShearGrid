import nodemailer, { Transporter } from 'nodemailer';

export interface EmailClienteOptions {
  clienteNombre: string;
  clienteCorreo: string;
  negocioNombre: string;
  servicioNombre: string;
  barberoNombre: string;
  fecha: string;
  horaInicio: string;
  tokenConfirmacion: string;
}

export interface EmailBarberoOptions {
  barberoNombre: string;
  barberoCorreo: string;
  negocioNombre: string;
  servicioNombre: string;
  clienteNombre: string;
  clienteTelefono: string;
  clienteCorreo: string;
  fecha: string;
  horaInicio: string;
  notas?: string | null;
}

export interface EmailBarberoConfirmadaGoogleOptions {
  barberoNombre: string;
  barberoCorreo: string;
  negocioNombre: string;
  servicioNombre: string;
  clienteNombre: string;
  clienteTelefono?: string;
  clienteCorreo?: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  googleEventId?: string;
  htmlLink?: string;
}

class EmailService {
  private transporter: Transporter | null = null;
  private appUrl: string;

  constructor() {
    this.appUrl = process.env.APP_URL || 'http://localhost:5173';
    this.initTransporter();
  }

  private initTransporter() {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      console.log('📧 [EmailService] Servidor SMTP configurado:', host);
    } else {
      console.log('ℹ️ [EmailService] SMTP no configurado en .env. Los correos se registrarán detalladamente en consola.');
    }
  }

  /**
   * Envía correo de confirmación al cliente con el enlace de validación
   */
  async sendClienteConfirmacion(options: EmailClienteOptions): Promise<boolean> {
    const confirmationUrl = `${this.appUrl}/reservas/confirmar/${options.tokenConfirmacion}`;
    const subject = `Confirma tu reserva en ${options.negocioNombre}`;

    const textContent = `
Hola ${options.clienteNombre},

Has solicitado una cita en ${options.negocioNombre} con los siguientes detalles:
- Servicio: ${options.servicioNombre}
- Barbero: ${options.barberoNombre}
- Fecha: ${options.fecha}
- Hora: ${options.horaInicio}

Estado: PENDIENTE DE CONFIRMACIÓN

Para confirmar tu asistencia, haz clic en el siguiente enlace:
${confirmationUrl}

¡Gracias por preferir ${options.negocioNombre}!
    `.trim();

    const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 12px; overflow: hidden; border: 1px solid #1e293b;">
        <div style="background: linear-gradient(135deg, #1e1b4b, #312e81); padding: 30px; text-align: center;">
          <h1 style="margin: 0; color: #60a5fa; font-size: 26px; font-weight: 700;">${options.negocioNombre}</h1>
          <p style="margin: 8px 0 0; color: #94a3b8; font-size: 15px;">Confirmación Preliminar de Reserva</p>
        </div>
        
        <div style="padding: 32px 28px;">
          <p style="font-size: 16px; color: #e2e8f0; margin-top: 0;">Hola <strong>${options.clienteNombre}</strong>,</p>
          <p style="font-size: 14px; color: #94a3b8; line-height: 1.6;">
            Hemos recibido tu solicitud de reserva. Para garantizar tu turno con el barbero, por favor confirma tu cita haciendo clic en el botón de abajo:
          </p>
          
          <div style="background: #1e293b; border-radius: 8px; padding: 20px; margin: 24px 0; border: 1px solid #334155;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Servicio:</td>
                <td style="padding: 8px 0; color: #f8fafc; font-weight: 600; text-align: right;">${options.servicioNombre}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Barbero:</td>
                <td style="padding: 8px 0; color: #f8fafc; font-weight: 600; text-align: right;">${options.barberoNombre}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Fecha:</td>
                <td style="padding: 8px 0; color: #38bdf8; font-weight: 600; text-align: right;">${options.fecha}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Hora:</td>
                <td style="padding: 8px 0; color: #38bdf8; font-weight: 600; text-align: right;">${options.horaInicio}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Estado actual:</td>
                <td style="padding: 8px 0; color: #fbbf24; font-weight: 600; text-align: right;">PENDIENTE</td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; margin: 32px 0;">
            <a href="${confirmationUrl}" style="background: #2563eb; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; display: inline-block; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);">
              Confirmar Mi Cita Ahora
            </a>
          </div>

          <p style="font-size: 12px; color: #64748b; text-align: center; margin-bottom: 0;">
            Si el botón no funciona, copia y pega este enlace en tu navegador:<br/>
            <a href="${confirmationUrl}" style="color: #60a5fa; word-break: break-all;">${confirmationUrl}</a>
          </p>
        </div>

        <div style="background: #090d16; padding: 16px; text-align: center; font-size: 12px; color: #475569;">
          &copy; ${new Date().getFullYear()} ${options.negocioNombre} &bull; BarberFlow Platform
        </div>
      </div>
    `;

    console.log(`\n========================================================`);
    console.log(`📧 [EMAIL TO CLIENT] Enlace de Confirmación`);
    console.log(`Destinatario: ${options.clienteCorreo}`);
    console.log(`Asunto: ${subject}`);
    console.log(`URL de Confirmación: ${confirmationUrl}`);
    console.log(`========================================================\n`);

    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: process.env.SMTP_FROM || `"${options.negocioNombre}" <reservas@barberflow.com>`,
          to: options.clienteCorreo,
          subject,
          text: textContent,
          html: htmlContent,
        });
        return true;
      } catch (err) {
        console.error('❌ [EmailService] Error enviando correo a cliente:', err);
        return false;
      }
    }

    return true;
  }

  /**
   * Envía correo de notificación informativa al barbero
   */
  async sendBarberoNotificacion(options: EmailBarberoOptions): Promise<boolean> {
    const subject = `Nueva solicitud de cita pendiente - ${options.clienteNombre}`;

    const textContent = `
Hola ${options.barberoNombre},

Tienes una nueva solicitud de cita pendiente de validar en ${options.negocioNombre}:
- Cliente: ${options.clienteNombre}
- Teléfono: ${options.clienteTelefono}
- Correo: ${options.clienteCorreo}
- Servicio: ${options.servicioNombre}
- Fecha: ${options.fecha}
- Hora: ${options.horaInicio}
${options.notas ? `- Notas: ${options.notas}` : ''}

Estado: PENDIENTE DE VALIDACIÓN

Ingresa a tu panel de BarberFlow para gestionar tu agenda.
    `.trim();

    const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 12px; overflow: hidden; border: 1px solid #1e293b;">
        <div style="background: linear-gradient(135deg, #1e1b4b, #4338ca); padding: 24px; text-align: center;">
          <h2 style="margin: 0; color: #a5b4fc; font-size: 22px;">Nueva Solicitud de Cita</h2>
          <p style="margin: 6px 0 0; color: #cbd5e1; font-size: 14px;">${options.negocioNombre}</p>
        </div>
        
        <div style="padding: 28px;">
          <p style="font-size: 15px; color: #e2e8f0; margin-top: 0;">Hola <strong>${options.barberoNombre}</strong>,</p>
          <p style="font-size: 14px; color: #94a3b8; line-height: 1.6;">
            Un cliente ha solicitado una cita en tu turno y se encuentra en estado <strong style="color: #fbbf24;">PENDIENTE</strong> de confirmación preliminar.
          </p>

          <div style="background: #1e293b; border-radius: 8px; padding: 18px; margin: 20px 0; border: 1px solid #334155;">
            <h4 style="margin: 0 0 12px 0; color: #38bdf8; font-size: 15px;">Datos del Cliente</h4>
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <tr>
                <td style="padding: 6px 0; color: #94a3b8;">Nombre:</td>
                <td style="padding: 6px 0; color: #f8fafc; font-weight: 600;">${options.clienteNombre}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #94a3b8;">Teléfono:</td>
                <td style="padding: 6px 0; color: #f8fafc; font-weight: 600;">${options.clienteTelefono}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #94a3b8;">Correo:</td>
                <td style="padding: 6px 0; color: #f8fafc; font-weight: 600;">${options.clienteCorreo}</td>
              </tr>
            </table>

            <h4 style="margin: 16px 0 12px 0; color: #38bdf8; font-size: 15px;">Detalles de la Cita</h4>
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <tr>
                <td style="padding: 6px 0; color: #94a3b8;">Servicio:</td>
                <td style="padding: 6px 0; color: #f8fafc; font-weight: 600;">${options.servicioNombre}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #94a3b8;">Fecha y Hora:</td>
                <td style="padding: 6px 0; color: #38bdf8; font-weight: 600;">${options.fecha} a las ${options.horaInicio}</td>
              </tr>
              ${options.notas ? `
              <tr>
                <td style="padding: 6px 0; color: #94a3b8;">Notas:</td>
                <td style="padding: 6px 0; color: #cbd5e1; font-style: italic;">${options.notas}</td>
              </tr>
              ` : ''}
            </table>
          </div>

          <div style="text-align: center; margin: 24px 0 12px 0;">
            <a href="${this.appUrl}/agenda" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
              Revisar en mi Agenda
            </a>
          </div>
        </div>

        <div style="background: #090d16; padding: 14px; text-align: center; font-size: 12px; color: #475569;">
          Notificación automática &bull; BarberFlow
        </div>
      </div>
    `;

    console.log(`\n========================================================`);
    console.log(`📧 [EMAIL TO BARBER] Notificación de Cita Pendiente`);
    console.log(`Destinatario Barbero: ${options.barberoCorreo}`);
    console.log(`Asunto: ${subject}`);
    console.log(`Cliente: ${options.clienteNombre} (${options.clienteTelefono})`);
    console.log(`========================================================\n`);

    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: process.env.SMTP_FROM || `"${options.negocioNombre}" <alertas@barberflow.com>`,
          to: options.barberoCorreo,
          subject,
          text: textContent,
          html: htmlContent,
        });
        return true;
      } catch (err) {
        console.error('❌ [EmailService] Error enviando correo al barbero:', err);
        return false;
      }
    }

    return true;
  }

  /**
   * Notifica al barbero que una cita fue CONFIRMADA y sincronizada con Google Calendar
   */
  async sendBarberoConfirmadaConGoogle(options: EmailBarberoConfirmadaGoogleOptions): Promise<boolean> {
    const subject = `📅 Cita Confirmada y Sincronizada en Google Calendar - ${options.clienteNombre}`;

    const textContent = `
Hola ${options.barberoNombre},

¡Una cita ha sido CONFIRMADA por el cliente y sincronizada con tu Google Calendar!
- Cliente: ${options.clienteNombre}
- Teléfono: ${options.clienteTelefono || 'No proporcionado'}
- Correo: ${options.clienteCorreo || 'No proporcionado'}
- Servicio: ${options.servicioNombre}
- Fecha: ${options.fecha}
- Horario: ${options.horaInicio} a ${options.horaFin}
- ID Google Calendar: ${options.googleEventId || 'Sincronizado'}

BarberFlow Platform
    `.trim();

    const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 12px; overflow: hidden; border: 1px solid #1e293b;">
        <div style="background: linear-gradient(135deg, #065f46, #047857); padding: 26px; text-align: center;">
          <h2 style="margin: 0; color: #6ee7b7; font-size: 22px;">✅ Cita Confirmada & Sincronizada</h2>
          <p style="margin: 6px 0 0; color: #d1fae5; font-size: 14px;">Google Calendar &bull; ${options.negocioNombre}</p>
        </div>
        
        <div style="padding: 28px;">
          <p style="font-size: 15px; color: #e2e8f0; margin-top: 0;">Hola <strong>${options.barberoNombre}</strong>,</p>
          <p style="font-size: 14px; color: #94a3b8; line-height: 1.6;">
            El cliente ha verificado su enlace de confirmación. La cita ha pasado a estado <strong style="color: #4ade80;">CONFIRMADA</strong> y ha sido creada con éxito en Google Calendar.
          </p>

          <div style="background: #1e293b; border-radius: 8px; padding: 20px; margin: 20px 0; border: 1px solid #334155;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Cliente:</td>
                <td style="padding: 8px 0; color: #f8fafc; font-weight: 600; text-align: right;">${options.clienteNombre}</td>
              </tr>
              ${options.clienteTelefono ? `
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Teléfono:</td>
                <td style="padding: 8px 0; color: #38bdf8; font-weight: 600; text-align: right;">${options.clienteTelefono}</td>
              </tr>
              ` : ''}
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Servicio:</td>
                <td style="padding: 8px 0; color: #f8fafc; font-weight: 600; text-align: right;">${options.servicioNombre}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Fecha:</td>
                <td style="padding: 8px 0; color: #4ade80; font-weight: 600; text-align: right;">${options.fecha}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Horario:</td>
                <td style="padding: 8px 0; color: #4ade80; font-weight: 600; text-align: right;">${options.horaInicio} - ${options.horaFin}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Google Event ID:</td>
                <td style="padding: 8px 0; color: #a5b4fc; font-family: monospace; font-size: 12px; text-align: right;">${options.googleEventId || 'gcal_synced'}</td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; margin: 24px 0 10px;">
            ${options.htmlLink ? `
              <a href="${options.htmlLink}" style="background: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; margin-right: 8px;">
                Ver en Google Calendar
              </a>
            ` : ''}
            <a href="${this.appUrl}/agenda" style="background: #334155; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
              Ver en BarberFlow
            </a>
          </div>
        </div>

        <div style="background: #090d16; padding: 14px; text-align: center; font-size: 12px; color: #475569;">
          Sincronización automática &bull; Google Calendar API
        </div>
      </div>
    `;

    console.log(`\n========================================================`);
    console.log(`📅 [EMAIL TO BARBER] Cita Confirmada & Sincronizada con Google Calendar`);
    console.log(`Destinatario Barbero: ${options.barberoCorreo}`);
    console.log(`Cliente: ${options.clienteNombre}`);
    console.log(`Fecha & Hora: ${options.fecha} (${options.horaInicio} - ${options.horaFin})`);
    console.log(`Google Event ID: ${options.googleEventId}`);
    console.log(`========================================================\n`);

    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: process.env.SMTP_FROM || `"${options.negocioNombre}" <alertas@barberflow.com>`,
          to: options.barberoCorreo,
          subject,
          text: textContent,
          html: htmlContent,
        });
        return true;
      } catch (err) {
        console.error('❌ [EmailService] Error enviando correo al barbero:', err);
        return false;
      }
    }

    return true;
  }
}

export const emailService = new EmailService();

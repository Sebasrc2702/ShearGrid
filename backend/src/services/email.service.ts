import nodemailer, { Transporter, SendMailOptions } from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';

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

export interface EmailConfirmadaGoogleOptions {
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
  notas?: string | null;
  googleEventId?: string | null;
}

function reloadEnvVars() {
  dotenv.config({ path: path.resolve(process.cwd(), '.env'), override: true });
  dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env'), override: true });
  dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });
}

reloadEnvVars();

function createSmtpTransporter(overridePort?: number): { transporter: Transporter; smtpSender: string } {
  reloadEnvVars();
  const smtpSender = (process.env.EMAIL_USER || '').trim();
  const smtpPass = (process.env.EMAIL_PASS || '').replace(/\s+/g, '').trim();
  const host = (process.env.EMAIL_HOST || 'smtp.gmail.com').trim();
  const port = overridePort || parseInt(process.env.EMAIL_PORT || '465', 10);
  const secure = port === 465;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user: smtpSender,
      pass: smtpPass,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });

  return { transporter, smtpSender };
}

export const transporter: Transporter = createSmtpTransporter().transporter;

// Verificación inicial del transporte SMTP al arrancar el servidor
if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  transporter.verify((error) => {
    if (error) {
      console.error('❌ [EmailService] Error al autenticar con el servidor SMTP:', error.message);
    } else {
      console.log('✅ [EmailService] Transporte SMTP listo y autenticado.');
    }
  });
}

class EmailService {
  private getAppUrl(): string {
    reloadEnvVars();
    return (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
  }

  /**
   * Ejecuta sendMail utilizando únicamente EMAIL_USER / EMAIL_PASS como remitente SMTP autenticado
   * y conservando intacto el destinatario dinámico (mailOptions.to).
   */
  private async dispatchDynamicMail(mailOptions: SendMailOptions, negocioNombre: string): Promise<void> {
    const { transporter: activeTransporter, smtpSender } = createSmtpTransporter();

    const finalOptions: SendMailOptions = {
      ...mailOptions,
      from: `"${negocioNombre}" <${smtpSender}>`,
    };

    try {
      const info = await activeTransporter.sendMail(finalOptions);
      console.log(`✅ [EmailService] Correo enviado exitosamente a [${mailOptions.to}] (MessageId: ${info.messageId})`);
    } catch (err: any) {
      // Si el puerto 465 es bloqueado por red local, reintenta por puerto 587 STARTTLS con el mismo transporte autenticado
      if (err?.code === 'ETIMEDOUT' || err?.code === 'ESOCKET' || err?.code === 'ECONNECTION') {
        const { transporter: fallback587 } = createSmtpTransporter(587);
        const info587 = await fallback587.sendMail(finalOptions);
        console.log(`✅ [EmailService] Correo enviado exitosamente (puerto 587) a [${mailOptions.to}] (MessageId: ${info587.messageId})`);
        return;
      }
      throw err;
    }
  }

  /**
   * 1. Envía correo de confirmación preliminar al cliente.
   * Destinatario (to): Exactamente el string ingresado en cliente_correo en tiempo de ejecución.
   */
  async sendClienteConfirmacion(options: EmailClienteOptions): Promise<void> {
    const appUrl = this.getAppUrl();
    const confirmationUrl = `${appUrl}/confirmar/${options.tokenConfirmacion}`;
    const subject = `Confirma tu reserva en ${options.negocioNombre}`;

    const textContent = `
Hola ${options.clienteNombre},

Has solicitado una cita en ${options.negocioNombre} con los siguientes detalles:
- Servicio: ${options.servicioNombre}
- Barbero: ${options.barberoNombre}
- Fecha: ${options.fecha}
- Hora: ${options.horaInicio}

Estado: PENDIENTE DE CONFIRMACIÓN

Para confirmar tu asistencia y sincronizar tu turno, haz clic en el siguiente enlace:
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
            Hemos recibido tu solicitud de reserva. Para confirmar definitivamente tu turno con el barbero, haz clic en el botón de abajo:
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
                <td style="padding: 8px 0; color: #60a5fa; font-weight: 600; text-align: right;">${options.fecha}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Hora:</td>
                <td style="padding: 8px 0; color: #60a5fa; font-weight: 600; text-align: right;">${options.horaInicio} hrs</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Estado:</td>
                <td style="padding: 8px 0; color: #fbbf24; font-weight: 600; text-align: right;">PENDIENTE DE VALIDACIÓN</td>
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

    // Destinatario 100% dinámico: el correo exacto digitado por el cliente en el formulario (options.clienteCorreo)
    await this.dispatchDynamicMail(
      {
        to: options.clienteCorreo,
        subject,
        text: textContent,
        html: htmlContent,
      },
      options.negocioNombre
    );
  }

  /**
   * 2. Envía correo informativo al barbero seleccionado.
   * Destinatario (to): Exactamente la columna `correo` de la tabla `usuarios` para el `barbero_id` seleccionado.
   */
  async sendBarberoNotificacion(options: EmailBarberoOptions): Promise<void> {
    const appUrl = this.getAppUrl();
    const subject = `Nueva solicitud de cita pendiente - ${options.clienteNombre}`;

    const textContent = `
Hola ${options.barberoNombre},

Tienes una nueva solicitud de cita pendiente de validar en ${options.negocioNombre}:
- Cliente: ${options.clienteNombre}
- Teléfono: ${options.clienteTelefono}
- Correo del cliente: ${options.clienteCorreo}
- Servicio: ${options.servicioNombre}
- Fecha: ${options.fecha}
- Hora: ${options.horaInicio}
${options.notas ? `- Notas: ${options.notas}` : ''}

Estado: PENDIENTE DE VALIDACIÓN DEL CLIENTE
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
            El cliente <strong>${options.clienteNombre}</strong> ha solicitado una cita contigo y se encuentra en estado <strong style="color: #fbbf24;">PENDIENTE</strong> mientras confirma su correo.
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
            <a href="${appUrl}/agenda" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
              Revisar en mi Agenda
            </a>
          </div>
        </div>
      </div>
    `;

    // Destinatario 100% dinámico: la columna `correo` del barbero en la tabla `usuarios` (options.barberoCorreo)
    await this.dispatchDynamicMail(
      {
        to: options.barberoCorreo,
        subject,
        text: textContent,
        html: htmlContent,
      },
      options.negocioNombre
    );
  }

  /**
   * 3. Correo Informativo de Solo Lectura para el Barbero tras la confirmación:
   * Notifica que la cita ya fue agendada automáticamente en su Google Calendar sin requerir acción manual.
   */
  async sendBarberoConfirmadaConGoogle(options: EmailConfirmadaGoogleOptions): Promise<void> {
    const subject = `Nueva cita agendada automáticamente en tu calendario - ${options.clienteNombre}`;

    const textContent = `
Hola ${options.barberoNombre},

Nueva cita agendada automáticamente en tu calendario (${options.negocioNombre}):

- Servicio: ${options.servicioNombre}
- Cliente: ${options.clienteNombre}
- Teléfono: ${options.clienteTelefono || 'No registrado'}
- Correo del cliente: ${options.clienteCorreo || 'No registrado'}
- Fecha: ${options.fecha}
- Horario: ${options.horaInicio} a ${options.horaFin}
- Notas: ${options.notas || 'Sin notas'}

Este turno ya fue sincronizado de forma automática en tu Google Calendar. No necesitas realizar ninguna confirmación adicional.
    `.trim();

    const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 12px; overflow: hidden; border: 1px solid #1e293b;">
        <div style="background: linear-gradient(135deg, #065f46, #047857); padding: 26px; text-align: center;">
          <h2 style="margin: 0; color: #6ee7b7; font-size: 21px;">Nueva cita agendada automáticamente en tu calendario</h2>
          <p style="margin: 6px 0 0; color: #d1fae5; font-size: 14px;">${options.negocioNombre}</p>
        </div>
        
        <div style="padding: 28px;">
          <p style="font-size: 15px; color: #e2e8f0; margin-top: 0;">Hola <strong>${options.barberoNombre}</strong>,</p>
          <p style="font-size: 14px; color: #94a3b8; line-height: 1.6;">
            El cliente ha confirmado su asistencia. La cita ha pasado a estado <strong style="color: #4ade80;">CONFIRMADA</strong> y ya fue sincronizada automáticamente en tu <strong>Google Calendar</strong>:
          </p>

          <div style="background: #1e293b; border-radius: 8px; padding: 20px; margin: 20px 0; border: 1px solid #334155;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Servicio:</td>
                <td style="padding: 8px 0; color: #f8fafc; font-weight: 600; text-align: right;">${options.servicioNombre}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Cliente:</td>
                <td style="padding: 8px 0; color: #f8fafc; font-weight: 600; text-align: right;">${options.clienteNombre}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Teléfono:</td>
                <td style="padding: 8px 0; color: #f8fafc; font-weight: 600; text-align: right;">${options.clienteTelefono || 'No registrado'}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Fecha y Hora:</td>
                <td style="padding: 8px 0; color: #4ade80; font-weight: 600; text-align: right;">${options.fecha} (${options.horaInicio} - ${options.horaFin})</td>
              </tr>
              ${options.notas ? `
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Notas:</td>
                <td style="padding: 8px 0; color: #cbd5e1; text-align: right;">${options.notas}</td>
              </tr>
              ` : ''}
            </table>
          </div>

          <p style="font-size: 12.5px; color: #64748b; text-align: center; margin-bottom: 0;">
            Notificación informativa automática &bull; No requiere acción manual de tu parte.
          </p>
        </div>
      </div>
    `;

    await this.dispatchDynamicMail(
      {
        to: options.barberoCorreo,
        subject,
        text: textContent,
        html: htmlContent,
      },
      options.negocioNombre
    );
  }
}

export const emailService = new EmailService();

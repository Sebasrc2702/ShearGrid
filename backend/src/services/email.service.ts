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
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
  dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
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
  /**
   * URL del frontend para los enlaces de los correos. Sale únicamente de la configuración del
   * servidor: nunca de datos de la petición, para que nadie pueda hacer que un correo legítimo
   * apunte a otro sitio.
   */
  private getAppUrl(): string {
    reloadEnvVars();

    const candidate =
      process.env.FRONTEND_URL ||
      process.env.APP_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : '') ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '') ||
      'http://localhost:3000';

    return candidate
      .trim()
      .replace(/localhost:5173\b/gi, 'localhost:3000')
      .replace(/127\.0\.0\.1:5173\b/g, '127.0.0.1:3000')
      .replace(/\/+$/, '');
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
   * Estilo visual unificado: Paleta limpia clásica Azul y Blanco (#F8FAFC, #FFFFFF, #2563EB, #0F172A).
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
- Hora: ${options.horaInicio} hrs

Estado: PENDIENTE DE CONFIRMACIÓN

Para confirmar tu asistencia y sincronizar tu turno, haz clic en el siguiente enlace:
${confirmationUrl}

¡Gracias por preferir ${options.negocioNombre}!
    `.trim();

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Confirmación de Reserva</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8FAFC; padding: 40px 16px;">
          <tr>
            <td align="center">
              <!-- CONTENEDOR PRINCIPAL: TARJETA BLANCA -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04); overflow: hidden; text-align: left;">
                
                <!-- ENCABEZADO LIMPIO -->
                <tr>
                  <td style="padding: 36px 32px 24px; text-align: center; border-bottom: 1px solid #E2E8F0; background-color: #FFFFFF;">
                    <div style="display: inline-block; padding: 4px 12px; background-color: #EFF6FF; border-radius: 9999px; margin-bottom: 12px;">
                      <span style="font-size: 11px; font-weight: 700; color: #2563EB; letter-spacing: 0.05em; text-transform: uppercase;">BarberFlow &bull; Notificación Oficial</span>
                    </div>
                    <h1 style="margin: 0; color: #0F172A; font-size: 24px; font-weight: 800; letter-spacing: -0.025em; line-height: 1.25;">
                      ${options.negocioNombre}
                    </h1>
                    <p style="margin: 8px 0 0; color: #64748B; font-size: 14px; font-weight: 500;">
                      Confirmación Preliminar de Reserva
                    </p>
                  </td>
                </tr>

                <!-- CUERPO DEL CORREO -->
                <tr>
                  <td style="padding: 32px;">
                    <p style="margin: 0 0 14px; font-size: 16px; color: #0F172A; font-weight: 600;">
                      Hola ${options.clienteNombre},
                    </p>
                    <p style="margin: 0 0 24px; font-size: 14.5px; color: #475569; line-height: 1.6;">
                      Hemos recibido tu solicitud de agendamiento. Para asegurar tu turno con el profesional y sincronizarlo de forma automática, confirma tu reserva a través del siguiente botón:
                    </p>

                    <!-- CAJA DE DETALLES DE LA CITA -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; margin-bottom: 28px;">
                      <tr>
                        <td style="padding: 20px 24px;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size: 14px; border-collapse: collapse;">
                            <tr>
                              <td style="padding: 8px 0; color: #64748B; font-weight: 500; width: 38%;">Servicio:</td>
                              <td style="padding: 8px 0; color: #0F172A; font-weight: 700; text-align: right;">${options.servicioNombre}</td>
                            </tr>
                            <tr>
                              <td style="padding: 8px 0; border-top: 1px solid #F1F5F9; color: #64748B; font-weight: 500;">Barbero asignado:</td>
                              <td style="padding: 8px 0; border-top: 1px solid #F1F5F9; color: #0F172A; font-weight: 700; text-align: right;">${options.barberoNombre}</td>
                            </tr>
                            <tr>
                              <td style="padding: 8px 0; border-top: 1px solid #F1F5F9; color: #64748B; font-weight: 500;">Fecha de la cita:</td>
                              <td style="padding: 8px 0; border-top: 1px solid #F1F5F9; color: #2563EB; font-weight: 700; text-align: right;">${options.fecha}</td>
                            </tr>
                            <tr>
                              <td style="padding: 8px 0; border-top: 1px solid #F1F5F9; color: #64748B; font-weight: 500;">Hora programada:</td>
                              <td style="padding: 8px 0; border-top: 1px solid #F1F5F9; color: #2563EB; font-weight: 700; text-align: right;">${options.horaInicio} hrs</td>
                            </tr>
                            <tr>
                              <td style="padding: 8px 0; border-top: 1px solid #F1F5F9; color: #64748B; font-weight: 500;">Estado actual:</td>
                              <td style="padding: 8px 0; border-top: 1px solid #F1F5F9; text-align: right;">
                                <span style="display: inline-block; background-color: #FEF3C7; color: #B45309; font-size: 11.5px; font-weight: 700; padding: 3px 8px; border-radius: 6px; letter-spacing: 0.03em;">
                                  PENDIENTE DE CONFIRMACIÓN
                                </span>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>

                    <!-- BOTÓN DE ACCIÓN PRINCIPAL -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td align="center" style="padding: 8px 0 16px;">
                          <a href="${confirmationUrl}" target="_blank" style="background-color: #2563EB; color: #FFFFFF; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 32px; border-radius: 8px; display: inline-block; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25); text-align: center;">
                            Confirmar Mi Cita Ahora
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- PIE DEL CORREO -->
                <tr>
                  <td style="padding: 20px 32px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 12px; color: #64748B;">
                    &copy; ${new Date().getFullYear()} <strong>${options.negocioNombre}</strong> &bull; Sistema de Gestión BarberFlow
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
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
   * Paleta unificada: Azul y Blanco (#F8FAFC, #FFFFFF, #2563EB, #0F172A).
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
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Nueva Solicitud de Cita</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8FAFC; padding: 40px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04); overflow: hidden; text-align: left;">
                
                <!-- HEADER -->
                <tr>
                  <td style="padding: 32px 32px 20px; text-align: center; border-bottom: 1px solid #E2E8F0;">
                    <div style="display: inline-block; padding: 4px 12px; background-color: #EFF6FF; border-radius: 9999px; margin-bottom: 10px;">
                      <span style="font-size: 11px; font-weight: 700; color: #2563EB; text-transform: uppercase;">Aviso de Agendamiento</span>
                    </div>
                    <h2 style="margin: 0; color: #0F172A; font-size: 22px; font-weight: 800;">Nueva Solicitud de Cita</h2>
                    <p style="margin: 6px 0 0; color: #64748B; font-size: 14px;">${options.negocioNombre}</p>
                  </td>
                </tr>

                <!-- CONTENIDO -->
                <tr>
                  <td style="padding: 28px 32px;">
                    <p style="font-size: 15px; color: #0F172A; margin: 0 0 12px; font-weight: 600;">
                      Hola ${options.barberoNombre},
                    </p>
                    <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 0 0 20px;">
                      El cliente <strong>${options.clienteNombre}</strong> ha solicitado una cita contigo. Se encuentra en estado <span style="color: #B45309; font-weight: 700;">PENDIENTE</span> mientras confirma su correo electrónico.
                    </p>

                    <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 18px 22px; margin-bottom: 24px;">
                      <h4 style="margin: 0 0 12px 0; color: #2563EB; font-size: 13.5px; text-transform: uppercase; letter-spacing: 0.04em;">Datos del Cliente</h4>
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size: 13.5px; border-collapse: collapse;">
                        <tr>
                          <td style="padding: 6px 0; color: #64748B;">Nombre:</td>
                          <td style="padding: 6px 0; color: #0F172A; font-weight: 700; text-align: right;">${options.clienteNombre}</td>
                        </tr>
                        <tr>
                          <td style="padding: 6px 0; border-top: 1px solid #F1F5F9; color: #64748B;">Teléfono:</td>
                          <td style="padding: 6px 0; border-top: 1px solid #F1F5F9; color: #0F172A; font-weight: 700; text-align: right;">${options.clienteTelefono}</td>
                        </tr>
                        <tr>
                          <td style="padding: 6px 0; border-top: 1px solid #F1F5F9; color: #64748B;">Correo:</td>
                          <td style="padding: 6px 0; border-top: 1px solid #F1F5F9; color: #0F172A; font-weight: 700; text-align: right;">${options.clienteCorreo}</td>
                        </tr>
                      </table>

                      <h4 style="margin: 16px 0 12px 0; color: #2563EB; font-size: 13.5px; text-transform: uppercase; letter-spacing: 0.04em;">Detalles del Turno</h4>
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size: 13.5px; border-collapse: collapse;">
                        <tr>
                          <td style="padding: 6px 0; color: #64748B;">Servicio:</td>
                          <td style="padding: 6px 0; color: #0F172A; font-weight: 700; text-align: right;">${options.servicioNombre}</td>
                        </tr>
                        <tr>
                          <td style="padding: 6px 0; border-top: 1px solid #F1F5F9; color: #64748B;">Fecha y Hora:</td>
                          <td style="padding: 6px 0; border-top: 1px solid #F1F5F9; color: #2563EB; font-weight: 700; text-align: right;">${options.fecha} a las ${options.horaInicio}</td>
                        </tr>
                        ${options.notas ? `
                        <tr>
                          <td style="padding: 6px 0; border-top: 1px solid #F1F5F9; color: #64748B;">Notas:</td>
                          <td style="padding: 6px 0; border-top: 1px solid #F1F5F9; color: #475569; font-style: italic; text-align: right;">${options.notas}</td>
                        </tr>
                        ` : ''}
                      </table>
                    </div>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td align="center">
                          <a href="${appUrl}/agenda" target="_blank" style="background-color: #2563EB; color: #FFFFFF; font-size: 14px; font-weight: 600; text-decoration: none; padding: 12px 28px; border-radius: 8px; display: inline-block;">
                            Revisar en mi Agenda
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- FOOTER -->
                <tr>
                  <td style="padding: 18px 32px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 12px; color: #64748B;">
                    &copy; ${new Date().getFullYear()} ${options.negocioNombre} &bull; BarberFlow Platform
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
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
   * Paleta unificada: Limpio, Azul y Blanco (#F8FAFC, #FFFFFF, #2563EB, #0F172A).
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
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Cita Sincronizada con Google Calendar</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8FAFC; padding: 40px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04); overflow: hidden; text-align: left;">
                
                <!-- HEADER -->
                <tr>
                  <td style="padding: 32px 32px 20px; text-align: center; border-bottom: 1px solid #E2E8F0;">
                    <div style="display: inline-block; padding: 4px 12px; background-color: #ECFDF5; border-radius: 9999px; margin-bottom: 10px;">
                      <span style="font-size: 11px; font-weight: 700; color: #059669; text-transform: uppercase;">Sincronización Automática</span>
                    </div>
                    <h2 style="margin: 0; color: #0F172A; font-size: 21px; font-weight: 800;">Cita Agendada en tu Google Calendar</h2>
                    <p style="margin: 6px 0 0; color: #64748B; font-size: 14px;">${options.negocioNombre}</p>
                  </td>
                </tr>

                <!-- CUERPO -->
                <tr>
                  <td style="padding: 28px 32px;">
                    <p style="font-size: 15px; color: #0F172A; margin: 0 0 12px; font-weight: 600;">
                      Hola ${options.barberoNombre},
                    </p>
                    <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 0 0 20px;">
                      El cliente ha confirmado su asistencia. La cita ha pasado a estado <strong style="color: #059669;">CONFIRMADA</strong> y ya fue sincronizada automáticamente en tu <strong>Google Calendar</strong>:
                    </p>

                    <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 18px 22px; margin-bottom: 24px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size: 14px; border-collapse: collapse;">
                        <tr>
                          <td style="padding: 7px 0; color: #64748B;">Servicio:</td>
                          <td style="padding: 7px 0; color: #0F172A; font-weight: 700; text-align: right;">${options.servicioNombre}</td>
                        </tr>
                        <tr>
                          <td style="padding: 7px 0; border-top: 1px solid #F1F5F9; color: #64748B;">Cliente:</td>
                          <td style="padding: 7px 0; border-top: 1px solid #F1F5F9; color: #0F172A; font-weight: 700; text-align: right;">${options.clienteNombre}</td>
                        </tr>
                        <tr>
                          <td style="padding: 7px 0; border-top: 1px solid #F1F5F9; color: #64748B;">Teléfono:</td>
                          <td style="padding: 7px 0; border-top: 1px solid #F1F5F9; color: #0F172A; font-weight: 700; text-align: right;">${options.clienteTelefono || 'No registrado'}</td>
                        </tr>
                        <tr>
                          <td style="padding: 7px 0; border-top: 1px solid #F1F5F9; color: #64748B;">Fecha y Horario:</td>
                          <td style="padding: 7px 0; border-top: 1px solid #F1F5F9; color: #2563EB; font-weight: 700; text-align: right;">${options.fecha} (${options.horaInicio} - ${options.horaFin})</td>
                        </tr>
                        ${options.notas ? `
                        <tr>
                          <td style="padding: 7px 0; border-top: 1px solid #F1F5F9; color: #64748B;">Notas:</td>
                          <td style="padding: 7px 0; border-top: 1px solid #F1F5F9; color: #475569; text-align: right;">${options.notas}</td>
                        </tr>
                        ` : ''}
                      </table>
                    </div>

                    <p style="font-size: 13px; color: #64748B; text-align: center; margin: 0; background-color: #F1F5F9; padding: 10px; border-radius: 6px;">
                      ℹ️ Notificación informativa automática &bull; No requiere ninguna acción adicional de tu parte.
                    </p>
                  </td>
                </tr>

                <!-- FOOTER -->
                <tr>
                  <td style="padding: 18px 32px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 12px; color: #64748B;">
                    &copy; ${new Date().getFullYear()} ${options.negocioNombre} &bull; BarberFlow Platform
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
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

import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema, ZodError } from 'zod';

/**
 * Función de sanitización profunda para strings de entrada:
 * - Elimina caracteres nulos (\0) y de control ASCII
 * - Elimina secuencias de escape hexadecimales/unicode sospechosas (\x, \u0000)
 * - Elimina etiquetas HTML/script (<, >) y secuencias de comentario SQL (-- y /* * /)
 * - Normaliza espacios en blanco extremos
 */
export function sanitizeString(input: string): string {
  return input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Caracteres de control y null byte
    .replace(/\\x[0-9a-fA-F]{2}/g, '')                 // Secuencias de escape hex
    .replace(/\\u0000/gi, '')                          // Null byte unicode
    .replace(/[<>]/g, '')                              // Prevención XSS básico en campos de texto
    .replace(/(--|\/\*|\*\/)/g, '')                    // Secuencias de comentario SQL
    .trim();
}

/**
 * Expresión regular compatible con todos los UUID de PostgreSQL (8-4-4-4-12 hexadecimal),
 * incluyendo tanto UUIDs v4 generados por gen_random_uuid() como UUIDs de semillas del sistema.
 */
const PG_UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const pgUuidString = (requiredMsg: string, invalidMsg: string) =>
  z
    .string({ message: requiredMsg })
    .trim()
    .regex(PG_UUID_REGEX, invalidMsg);

/**
 * Helper de Zod para strings sanitizados con longitud controlada
 */
const sanitizedString = (minLen: number, maxLen: number, fieldName: string) =>
  z
    .string({ message: `El campo ${fieldName} es obligatorio y debe ser texto.` })
    .transform(sanitizeString)
    .pipe(
      z
        .string()
        .min(minLen, `El campo ${fieldName} debe contener al menos ${minLen} caracteres.`)
        .max(maxLen, `El campo ${fieldName} no puede exceder los ${maxLen} caracteres.`)
    );

/**
 * Esquema Zod para validar el parámetro :slug de la barbería
 */
export const slugParamSchema = z.object({
  slug: sanitizedString(2, 80, 'slug').refine(
    (val) => /^[a-zA-Z0-9-_]+$/.test(val),
    'El identificador (slug) de la barbería contiene caracteres no permitidos.'
  ),
});

/**
 * Esquema Zod para validar el parámetro :token de confirmación/cancelación
 */
export const tokenConfirmacionParamSchema = z.object({
  token: pgUuidString(
    'El token de confirmación es obligatorio.',
    'El token de confirmación no tiene un formato UUID válido.'
  ),
});

/**
 * Esquema Zod para el endpoint público de Disponibilidad:
 * GET /api/v1/public/:slug/disponibilidad?barbero_id=UUID&fecha=YYYY-MM-DD&duracion_minutos=30
 */
export const disponibilidadPublicaQuerySchema = z.object({
  barbero_id: pgUuidString(
    'El parámetro barbero_id es obligatorio.',
    'El identificador barbero_id debe ser un UUID válido.'
  ),
  fecha: z
    .string({ message: 'El parámetro fecha es obligatorio.' })
    .trim()
    .max(10, 'La fecha no puede superar 10 caracteres.')
    .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'La fecha debe tener formato estricto YYYY-MM-DD.'),
  duracion_minutos: z
    .preprocess(
      (val) => (val === undefined || val === '' ? 30 : Number(val)),
      z
        .number({ message: 'duracion_minutos debe ser numérico.' })
        .int('duracion_minutos debe ser un número entero.')
        .min(5, 'La duración mínima permitida es de 5 minutos.')
        .max(480, 'La duración máxima permitida es de 480 minutos.')
    )
    .optional(),
});

/**
 * Esquema Zod para el endpoint de Disponibilidad por Barbero:
 * GET /api/v1/barberos/:id/disponibilidad?fecha=YYYY-MM-DD&servicio_id=UUID
 */
export const barberoIdParamSchema = z.object({
  id: pgUuidString(
    'El identificador del barbero (:id) es obligatorio.',
    'El identificador del barbero (:id) debe ser un UUID válido.'
  ),
});

export const disponibilidadBarberoQuerySchema = z.object({
  fecha: z
    .string({ message: 'El parámetro fecha es obligatorio.' })
    .trim()
    .max(10, 'La fecha no puede superar 10 caracteres.')
    .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'La fecha debe tener formato estricto YYYY-MM-DD.'),
  servicio_id: z
    .string()
    .trim()
    .regex(PG_UUID_REGEX, 'El parámetro servicio_id debe ser un UUID válido.')
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

/**
 * Esquema Zod estricto para el endpoint público de Reserva:
 * POST /api/v1/public/:slug/reservar
 */
export const reservarCitaBodySchema = z
  .object({
    servicio_id: pgUuidString(
      'El campo servicio_id es obligatorio.',
      'El campo servicio_id debe ser un UUID válido.'
    ),
    barbero_id: pgUuidString(
      'El campo barbero_id es obligatorio.',
      'El campo barbero_id debe ser un UUID válido.'
    ),
    fecha: z
      .string({ message: 'El campo fecha es obligatorio.' })
      .trim()
      .max(10, 'La fecha no puede exceder 10 caracteres.')
      .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'El campo fecha debe tener formato YYYY-MM-DD.'),
    hora_inicio: z
      .string({ message: 'El campo hora_inicio es obligatorio.' })
      .trim()
      .max(8, 'El campo hora_inicio no puede exceder 8 caracteres.')
      .regex(
        /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
        'El campo hora_inicio debe tener formato HH:MM (24 horas).'
      ),
    cliente_nombre: sanitizedString(2, 100, 'cliente_nombre').refine(
      (val) => /^[\p{L}\p{N}\s.,'()-]+$/u.test(val),
      'El nombre del cliente contiene caracteres inválidos.'
    ),
    cliente_telefono: sanitizedString(6, 25, 'cliente_telefono').refine(
      (val) => /^[0-9+\-\s()]{6,25}$/.test(val),
      'El teléfono del cliente solo puede contener dígitos y símbolos telefónicos válidos (+, -, espacios).'
    ),
    cliente_correo: z
      .string({ message: 'El correo electrónico del cliente es obligatorio.' })
      .transform((val) => sanitizeString(val).toLowerCase())
      .pipe(
        z
          .string()
          .max(120, 'El correo electrónico no puede exceder 120 caracteres.')
          .email('El correo electrónico proporcionado no tiene un formato válido.')
      ),
    notas: z
      .union([
        z
          .string()
          .transform(sanitizeString)
          .pipe(z.string().max(500, 'Las notas no pueden exceder los 500 caracteres.')),
        z.null(),
        z.undefined(),
      ])
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .strip(); // Elimina automáticamente cualquier campo adicional no declarado (ej. tenant_id o estado)

/**
 * Middleware genérico para validar params, query y/o body con esquemas de Zod
 */
export function validateRequest(schemas: {
  params?: ZodSchema;
  query?: ZodSchema;
  body?: ZodSchema;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params) as any;
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query) as any;
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const detalles = error.issues.map((issue) => ({
          campo: issue.path.join('.') || 'payload',
          mensaje: issue.message,
        }));

        res.status(400).json({
          success: false,
          message: detalles[0]?.mensaje || 'Datos de entrada inválidos o malformados.',
          errors: detalles,
        });
        return;
      }

      res.status(400).json({
        success: false,
        message: 'Solicitud rechazada por validación de seguridad.',
      });
    }
  };
}

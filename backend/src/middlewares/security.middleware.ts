import helmet from 'helmet';
import cors, { CorsOptions } from 'cors';
import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';

/**
 * 1. HELMET: Ocultamiento de metadatos (X-Powered-By) y cabeceras de endurecimiento HTTP
 *    - HSTS (Strict-Transport-Security)
 *    - X-Content-Type-Options: nosniff
 *    - X-Frame-Options: DENY (anti-clickjacking)
 *    - Referrer-Policy: strict-origin-when-cross-origin
 */
export const helmetMiddleware = helmet({
  hidePoweredBy: true,
  hsts: {
    maxAge: 31536000, // 1 año en segundos
    includeSubDomains: true,
    preload: true,
  },
  noSniff: true,
  frameguard: {
    action: 'deny',
  },
  xssFilter: true,
  referrerPolicy: {
    policy: 'strict-origin-when-cross-origin',
  },
  // Permitir que el frontend cargue imágenes estáticas (/uploads/logos, /uploads/banners)
  crossOriginResourcePolicy: {
    policy: 'cross-origin',
  },
});

/**
 * 2. CORS RESTRICTIVO: Solo permite orígenes explícitamente autorizados
 *    (Frontend de producción y entornos locales de desarrollo).
 */
const getAllowedOrigins = (): string[] => {
  const defaultOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://sheargrid.com',
    'https://www.sheargrid.com',
    'http://sheargrid.com',
  ];

  const envOrigins = (
    process.env.CORS_ORIGINS ||
    process.env.FRONTEND_URL ||
    process.env.APP_URL ||
    ''
  )
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (process.env.VERCEL_URL) {
    envOrigins.push(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    envOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  return Array.from(new Set([...defaultOrigins, ...envOrigins]));
};

export const corsOptions: CorsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    const allowedOrigins = getAllowedOrigins();

    // Permitir peticiones same-origin o herramientas internas del servidor sin cabecera Origin
    if (!origin) {
      callback(null, true);
      return;
    }

    const normalizedOrigin = origin.trim().replace(/\/+$/, '');
    if (
      allowedOrigins.includes(normalizedOrigin) ||
      normalizedOrigin.endsWith('.vercel.app') ||
      normalizedOrigin.endsWith('.sheargrid.com') ||
      normalizedOrigin.endsWith('.onrender.com') ||
      normalizedOrigin === 'https://sheargrid.com' ||
      normalizedOrigin === 'http://sheargrid.com'
    ) {
      callback(null, true);
    } else {
      callback(new Error(`Origen bloqueado por política CORS restrictiva: ${origin}`));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Access-Token', 'X-User-Id', 'X-Tenant-Id'],
  exposedHeaders: ['RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset'],
  credentials: true,
  maxAge: 86400, // Cachear preflight OPTIONS por 24 horas
  optionsSuccessStatus: 204,
};

export const corsMiddleware = cors(corsOptions);

/**
 * 3. RATE LIMITING: Protección contra ataques DoS, scraping y fuerza bruta
 */

// 3.1. Límite estricto para reserva pública y confirmación: máx. 10 solicitudes cada 15 minutos por IP
export const reservaConfirmacionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 10, // Máximo 10 solicitudes por ventana por IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  statusCode: 429,
  skip: () => process.env.NODE_ENV === 'test' || process.env.SKIP_RATE_LIMIT === 'true',
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      success: false,
      status: 429,
      error: 'Too Many Requests',
      message:
        'Has superado el límite máximo de 10 solicitudes por cada 15 minutos desde tu dirección IP. Por favor, espera unos minutos antes de volver a intentarlo.',
    });
  },
});

// 3.2. Límite general para endpoints de consulta y API: máx. 100 solicitudes por minuto por IP
export const generalApiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minuto
  limit: 100, // Máximo 100 solicitudes por minuto por IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  statusCode: 429,
  skip: () => process.env.NODE_ENV === 'test' || process.env.SKIP_RATE_LIMIT === 'true',
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      success: false,
      status: 429,
      error: 'Too Many Requests',
      message:
        'Demasiadas solicitudes desde esta dirección IP (límite de 100 peticiones por minuto). Por favor, reduce la frecuencia de consulta.',
    });
  },
});


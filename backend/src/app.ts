import express, { Application, Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import {
  helmetMiddleware,
  corsMiddleware,
  generalApiLimiter,
} from './middlewares/security.middleware';
import { UPLOADS_ROOT_DIR } from './middlewares/upload.middleware';
import authRoutes from './routes/auth.routes';
import moduloRoutes from './routes/modulo.routes';
import servicioRoutes from './routes/servicio.routes';
import categoriaServicioRoutes from './routes/categoriaServicio.routes';
import citaRoutes from './routes/cita.routes';
import negocioRoutes from './routes/negocio.routes';
import adminRoutes from './routes/admin.routes';
import dashboardRoutes from './routes/dashboard.routes';
import seguridadRoutes from './routes/seguridad.routes';
import publicRoutes from './routes/public.routes';
import barberoRoutes from './routes/barbero.routes';
import cajaRoutes from './routes/caja.routes';

const app: Application = express();

// Confiar en el primer salto del Reverse Proxy (Nginx / Cloudflare) para obtener la IP real en Rate Limiting
app.set('trust proxy', 1);

// 1. Ocultar cabecera X-Powered-By y aplicar endurecimiento de cabeceras HTTP con Helmet
app.disable('x-powered-by');
app.use(helmetMiddleware);

// 2. Política CORS restrictiva (únicamente orígenes autorizados de producción y desarrollo local)
app.use(corsMiddleware);

// 3. Parseo seguro de payloads con límite de tamaño para mitigar ataques de agotamiento de memoria
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Servir carpeta pública de archivos subidos (/uploads/logos/..., /uploads/banners/...)
try {
  if (fs.existsSync(UPLOADS_ROOT_DIR)) {
    app.use('/uploads', express.static(UPLOADS_ROOT_DIR));
  }
  const localUploads = path.resolve(process.cwd(), 'uploads');
  if (fs.existsSync(localUploads)) {
    app.use('/uploads', express.static(localUploads));
  }
} catch (staticErr) {
  console.warn('⚠️ [Server] Advertencia al configurar express.static para /uploads:', staticErr);
}

// Rutas de comprobación de salud del sistema (Health Check ligero para Render y monitorización)
const healthCheckHandler = (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'sheargrid-backend',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
  });
};

app.get('/health', healthCheckHandler);
app.get('/api/health', healthCheckHandler);
app.get('/api/v1/health', healthCheckHandler);
app.get('/', healthCheckHandler);

// 4. Rate Limiting global para endpoints generales de consulta (100 req / minuto por IP)
app.use('/api', generalApiLimiter);
app.use('/negocios', generalApiLimiter);
app.use('/barberos', generalApiLimiter);

// Rutas de autenticación (Soporta /auth, /api/auth y /api/v1/auth para Google OAuth Callback)
app.use('/auth', authRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/v1/auth', authRoutes);

// Rutas de la API Core de ShearGrid
app.use('/api/v1/modulos', moduloRoutes);
app.use('/api/v1/servicios', servicioRoutes);
app.use('/api/v1/categorias-servicio', categoriaServicioRoutes);
app.use('/api/v1/citas', citaRoutes);
app.use('/api/v1/negocio', negocioRoutes);
app.use('/api/v1/negocios', negocioRoutes);
app.use('/negocios', negocioRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/finanzas', dashboardRoutes);
app.use('/api/v1/seguridad', seguridadRoutes);
app.use('/api/v1/public', publicRoutes);
app.use('/api/v1/barberos', barberoRoutes);
app.use('/api/barberos', barberoRoutes);
app.use('/barberos', barberoRoutes);
app.use('/api/v1/caja', cajaRoutes);
app.use('/api/caja', cajaRoutes);

// Manejo de errores de CORS o payload malformado
app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
  if (err && err.message && err.message.includes('CORS')) {
    res.status(403).json({
      success: false,
      message: 'Acceso denegado por política CORS: origen no autorizado.',
    });
    return;
  }
  next(err);
});

// Manejo de rutas no encontradas (404)
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'Recurso no encontrado en el servidor',
  });
});

export default app;

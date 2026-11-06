import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import moduloRoutes from './routes/modulo.routes';
import servicioRoutes from './routes/servicio.routes';
import citaRoutes from './routes/cita.routes';
import negocioRoutes from './routes/negocio.routes';
import adminRoutes from './routes/admin.routes';
import dashboardRoutes from './routes/dashboard.routes';
import seguridadRoutes from './routes/seguridad.routes';
import publicRoutes from './routes/public.routes';
import barberoRoutes from './routes/barbero.routes';

const app: Application = express();

// Middlewares globales
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Ruta de comprobación de salud del sistema (Health Check)
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'BarberFlow - Multi-Tenant Backend API',
    uptime: process.uptime(),
  });
});

// Rutas de autenticación (Soporta /api/auth y /api/v1/auth)
app.use('/api/auth', authRoutes);
app.use('/api/v1/auth', authRoutes);

// Rutas de la API Core de BarberFlow
app.use('/api/v1/modulos', moduloRoutes);
app.use('/api/v1/servicios', servicioRoutes);
app.use('/api/v1/citas', citaRoutes);
app.use('/api/v1/negocio', negocioRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/finanzas', dashboardRoutes);
app.use('/api/v1/seguridad', seguridadRoutes);
app.use('/api/v1/public', publicRoutes);
app.use('/api/v1/barberos', barberoRoutes);
app.use('/api/barberos', barberoRoutes);
app.use('/barberos', barberoRoutes);

// Manejo de rutas no encontradas (404)
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'Recurso no encontrado en el servidor',
  });
});

export default app;

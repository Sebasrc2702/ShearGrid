import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller';
import { authenticateToken, tenantContext } from '../middlewares/auth.middleware';

const router = Router();

// Soporta con o sin token para vistas iniciales
router.get('/', DashboardController.getResumen);
router.get('/resumen', DashboardController.getResumen);
router.get('/balance', DashboardController.getResumen);

export default router;

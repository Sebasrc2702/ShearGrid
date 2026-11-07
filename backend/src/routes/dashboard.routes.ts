import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller';
import { authenticateToken, tenantContext } from '../middlewares/auth.middleware';

const router = Router();

// Proteger el dashboard con JWT verificado y aislamiento multi-tenant estricto
router.use(authenticateToken);
router.use(tenantContext);

router.get('/', DashboardController.getResumen);
router.get('/resumen', DashboardController.getResumen);
router.get('/balance', DashboardController.getResumen);

export default router;

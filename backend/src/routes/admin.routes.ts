import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authenticateToken, requireRole } from '../middlewares/auth.middleware';

const router = Router();

// Exclusivo para SUPERADMIN
router.use(authenticateToken);
router.use(requireRole(['SUPERADMIN']));

router.get('/tenants', AdminController.getTenants);
router.patch('/tenants/:id/estado', AdminController.updateTenantEstado);
router.post('/tenants', AdminController.createTenant);

export default router;

import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authenticateToken, requireRole } from '../middlewares/auth.middleware';
import { uploadLogoMiddleware } from '../middlewares/upload.middleware';

const router = Router();

// Exclusivo para SUPERADMIN
router.use(authenticateToken);
router.use(requireRole(['SUPERADMIN']));

router.get('/tenants', AdminController.getTenants);
router.post('/tenants', AdminController.createTenant);
router.put('/tenants/:id', AdminController.updateTenant);
router.patch('/tenants/:id/estado', AdminController.updateTenantEstado);
router.post('/tenants/:id/logo', uploadLogoMiddleware, AdminController.uploadTenantLogo);

export default router;

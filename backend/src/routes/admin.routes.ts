import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { SedeController } from '../controllers/sede.controller';
import { authenticateToken, requireRole } from '../middlewares/auth.middleware';
import { uploadLogoMiddleware, uploadBannerMiddleware } from '../middlewares/upload.middleware';

const router = Router();

// Exclusivo para SUPERADMIN
router.use(authenticateToken);
router.use(requireRole(['SUPERADMIN']));

router.get('/tenants', AdminController.getTenants);
router.post('/tenants', AdminController.createTenant);
router.put('/tenants/:id', AdminController.updateTenant);
router.patch('/tenants/:id/estado', AdminController.updateTenantEstado);
router.post('/tenants/:id/logo', uploadLogoMiddleware, AdminController.uploadTenantLogo);
router.post('/tenants/:id/banner', uploadBannerMiddleware, AdminController.uploadTenantBanner);
router.post('/upload/logo', uploadLogoMiddleware, AdminController.uploadLogoFile);
router.post('/upload/banner', uploadBannerMiddleware, AdminController.uploadBannerFile);

// Gestión directa de sedes por tenant desde Superadmin
router.get('/tenants/:id/sedes', (req, res, next) => { req.query.tenant_id = req.params.id; next(); }, SedeController.getSedes);
router.post('/tenants/:id/sedes', (req, res, next) => { req.body.tenant_id = req.params.id; next(); }, SedeController.createSede);
router.put('/tenants/:id/sedes/:sedeId', (req, res, next) => { req.body.tenant_id = req.params.id; req.params.id = req.params.sedeId; next(); }, SedeController.updateSede);

export default router;

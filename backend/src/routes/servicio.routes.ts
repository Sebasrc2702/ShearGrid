import { Router } from 'express';
import { ServicioController } from '../controllers/servicio.controller';
import { authenticateToken, tenantContext, requirePermission } from '../middlewares/auth.middleware';
import { uploadServicioImagenMiddleware } from '../middlewares/upload.middleware';

const router = Router();

// Todas las rutas de servicios están protegidas por autenticación y aislamiento multi-tenant
router.use(authenticateToken);
router.use(tenantContext);

router.get('/', ServicioController.getAll);
router.post('/imagen', requirePermission('MOD_SERVICIOS', 'crear'), uploadServicioImagenMiddleware, ServicioController.uploadImagen);
router.post('/', requirePermission('MOD_SERVICIOS', 'crear'), ServicioController.create);
router.put('/:id', requirePermission('MOD_SERVICIOS', 'editar'), ServicioController.update);
router.delete('/:id', requirePermission('MOD_SERVICIOS', 'eliminar'), ServicioController.delete);

export default router;

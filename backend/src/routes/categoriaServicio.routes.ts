import { Router } from 'express';
import { CategoriaServicioController } from '../controllers/categoriaServicio.controller';
import { authenticateToken, tenantContext, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);
router.use(tenantContext);

router.get('/', CategoriaServicioController.getAll);
router.post('/', requirePermission('MOD_SERVICIOS', 'crear'), CategoriaServicioController.create);
router.patch('/:id/estado', requirePermission('MOD_SERVICIOS', 'editar'), CategoriaServicioController.toggleActivo);

export default router;


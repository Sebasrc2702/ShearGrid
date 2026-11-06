import { Router } from 'express';
import { CitaController } from '../controllers/cita.controller';
import { authenticateToken, tenantContext, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);
router.use(tenantContext);

router.get('/', CitaController.getAll);
router.post('/', requirePermission('MOD_AGENDA', 'crear'), CitaController.create);
router.patch('/:id/estado', requirePermission('MOD_AGENDA', 'editar'), CitaController.updateEstado);
router.delete('/:id', requirePermission('MOD_AGENDA', 'eliminar'), CitaController.delete);

export default router;

import { Router } from 'express';
import { NegocioController } from '../controllers/negocio.controller';
import { authenticateToken, tenantContext, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);
router.use(tenantContext);

router.get('/', NegocioController.getInfo);
router.put('/', requirePermission('MOD_NEGOCIO', 'editar'), NegocioController.updateInfo);
router.post('/horarios', requirePermission('MOD_NEGOCIO', 'crear'), NegocioController.saveHorario);

export default router;

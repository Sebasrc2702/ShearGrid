import { Router } from 'express';
import { NegocioController } from '../controllers/negocio.controller';
import { authenticateToken, tenantContext, requirePermission } from '../middlewares/auth.middleware';
import { uploadLogoMiddleware, uploadBannerMiddleware } from '../middlewares/upload.middleware';

const router = Router();

router.use(authenticateToken);
router.use(tenantContext);

router.get('/', NegocioController.getInfo);
router.put('/', requirePermission('MOD_NEGOCIO', 'editar'), uploadLogoMiddleware, NegocioController.updateInfo);
router.post('/logo', requirePermission('MOD_NEGOCIO', 'editar'), uploadLogoMiddleware, NegocioController.uploadLogo);
router.post('/banner', requirePermission('MOD_NEGOCIO', 'editar'), uploadBannerMiddleware, NegocioController.uploadBanner);
router.post('/horarios', requirePermission('MOD_NEGOCIO', 'crear'), NegocioController.saveHorario);
router.delete('/horarios/:id', requirePermission('MOD_NEGOCIO', 'editar'), NegocioController.deleteHorario);

export default router;

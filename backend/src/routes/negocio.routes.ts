import { Router } from 'express';
import { NegocioController } from '../controllers/negocio.controller';
import { authenticateToken, tenantContext, requirePermission } from '../middlewares/auth.middleware';
import { uploadLogoMiddleware, uploadBannerMiddleware } from '../middlewares/upload.middleware';

const router = Router();

router.use(authenticateToken);
router.use(tenantContext);

// Middleware para autorizar gestión de horarios a administradores y barberos autónomos
const canManageHorarios = (req: any, res: any, next: any) => {
  const rol = (req.user?.rol || '').toUpperCase();
  if (['SUPERADMIN', 'ADMIN', 'OWNER', 'BARBER'].includes(rol)) {
    return next();
  }
  return requirePermission('MOD_NEGOCIO', 'crear')(req, res, next);
};

router.get('/', NegocioController.getInfo);
router.put('/', requirePermission('MOD_NEGOCIO', 'editar'), uploadLogoMiddleware, NegocioController.updateInfo);
router.post('/logo', requirePermission('MOD_NEGOCIO', 'editar'), uploadLogoMiddleware, NegocioController.uploadLogo);
router.post('/banner', requirePermission('MOD_NEGOCIO', 'editar'), uploadBannerMiddleware, NegocioController.uploadBanner);
router.post('/horarios', canManageHorarios, NegocioController.saveHorario);
router.delete('/horarios/:id', canManageHorarios, NegocioController.deleteHorario);

export default router;

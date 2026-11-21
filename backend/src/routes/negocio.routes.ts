import { Router } from 'express';
import { NegocioController } from '../controllers/negocio.controller';
import { SedeController } from '../controllers/sede.controller';
import { authenticateToken, tenantContext, requirePermission } from '../middlewares/auth.middleware';
import { uploadLogoMiddleware, uploadBannerMiddleware, uploadSedeImagenMiddleware } from '../middlewares/upload.middleware';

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

// Middleware para autorizar a administradores / owners (autoregistro y gestión de negocio)
const canManageNegocio = (req: any, res: any, next: any) => {
  const rol = (req.user?.rol || '').toUpperCase();
  if (['SUPERADMIN', 'ADMIN', 'OWNER'].includes(rol)) {
    return next();
  }
  return requirePermission('MOD_NEGOCIO', 'editar')(req, res, next);
};

router.get('/', NegocioController.getInfo);
router.post('/registrar-barberia', canManageNegocio, NegocioController.registrarMiBarberia);
router.post('/upload/logo', canManageNegocio, uploadLogoMiddleware, NegocioController.uploadOnboardingLogo);
router.post('/upload/banner', canManageNegocio, uploadBannerMiddleware, NegocioController.uploadOnboardingBanner);
router.put('/', requirePermission('MOD_NEGOCIO', 'editar'), uploadLogoMiddleware, NegocioController.updateInfo);
router.post('/logo', requirePermission('MOD_NEGOCIO', 'editar'), uploadLogoMiddleware, NegocioController.uploadLogo);
router.post('/banner', requirePermission('MOD_NEGOCIO', 'editar'), uploadBannerMiddleware, NegocioController.uploadBanner);
router.post('/horarios', canManageHorarios, NegocioController.saveHorario);
router.delete('/horarios/:id', canManageHorarios, NegocioController.deleteHorario);

// Gestión de sedes / sucursales del negocio
router.get('/sedes', SedeController.getSedes);
router.post('/sedes', canManageNegocio, uploadSedeImagenMiddleware, SedeController.createSede);
router.put('/sedes/:id', canManageNegocio, uploadSedeImagenMiddleware, SedeController.updateSede);
router.post('/sedes/:id/imagen', canManageNegocio, uploadSedeImagenMiddleware, SedeController.uploadImagen);
router.post('/sedes/:id/personal', canManageNegocio, SedeController.assignPersonal);
router.put('/sedes/personal/:usuarioId', canManageNegocio, SedeController.assignPersonal);

export default router;

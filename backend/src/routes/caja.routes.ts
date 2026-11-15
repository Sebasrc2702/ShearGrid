import { Router } from 'express';
import { CajaController } from '../controllers/caja.controller';
import { authenticateToken, tenantContext } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);
router.use(tenantContext);

// Middleware para autorizar a administradores, owners o barberos
const canAccessCaja = (req: any, res: any, next: any) => {
  const rol = (req.user?.rol || '').toUpperCase();
  if (['SUPERADMIN', 'ADMIN', 'OWNER', 'BARBER'].includes(rol)) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Acceso no autorizado al módulo de caja.',
  });
};

router.use(canAccessCaja);

router.get('/transacciones', CajaController.getTransacciones);
router.post('/transacciones', CajaController.createTransaccion);
router.get('/resumen', CajaController.getResumenDiario);

export default router;

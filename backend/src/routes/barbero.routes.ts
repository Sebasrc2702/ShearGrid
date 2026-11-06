import { Router } from 'express';
import { BarberoController } from '../controllers/barbero.controller';
import { authenticateToken, tenantContext } from '../middlewares/auth.middleware';

const router = Router();

// Listado de barberos con aislamiento multi-tenant estricto
router.get('/', authenticateToken, tenantContext, BarberoController.getBarberos);

// Endpoint de disponibilidad de slots libres (público / autenticado):
// GET /api/v1/barberos/:id/disponibilidad?fecha=YYYY-MM-DD&servicio_id=UUID
router.get('/:id/disponibilidad', BarberoController.getDisponibilidad);

// Registro de bloqueo manual por imprevistos o citas médicas
router.post('/:id/bloqueo', authenticateToken, tenantContext, BarberoController.createBloqueoManual);

export default router;

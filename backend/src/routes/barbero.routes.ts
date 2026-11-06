import { Router } from 'express';
import { BarberoController } from '../controllers/barbero.controller';

const router = Router();

// Endpoint de disponibilidad de slots libres:
// GET /api/v1/barberos/:id/disponibilidad?fecha=YYYY-MM-DD&servicio_id=UUID
router.get('/:id/disponibilidad', BarberoController.getDisponibilidad);

// Registro de bloqueo manual por imprevistos o citas médicas
router.post('/:id/bloqueo', BarberoController.createBloqueoManual);

export default router;

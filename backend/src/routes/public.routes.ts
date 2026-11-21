import { Router } from 'express';
import { PublicController } from '../controllers/public.controller';
import { SedeController } from '../controllers/sede.controller';
import { reservaConfirmacionLimiter, generalApiLimiter } from '../middlewares/security.middleware';
import {
  validateRequest,
  slugParamSchema,
  tokenConfirmacionParamSchema,
  disponibilidadPublicaQuerySchema,
  reservarCitaBodySchema,
} from '../middlewares/validation.middleware';

const router = Router();

// 1. Validación y confirmación de la cita mediante enlace/token de correo (máx. 10 req / 15 min por IP)
router.get(
  '/confirmar/:token',
  reservaConfirmacionLimiter,
  validateRequest({ params: tokenConfirmacionParamSchema }),
  PublicController.confirmarReserva
);

// 2. Consulta de bloques de horas disponibles por barbero y fecha (máx. 100 req / 1 min por IP + validación Zod)
router.get(
  '/:slug/disponibilidad',
  generalApiLimiter,
  validateRequest({ params: slugParamSchema, query: disponibilidadPublicaQuerySchema }),
  PublicController.getDisponibilidad
);

// 3. Envío de formulario público de reserva preliminar (máx. 10 req / 15 min por IP + validación estricta Zod)
router.post(
  '/:slug/reservar',
  reservaConfirmacionLimiter,
  validateRequest({ params: slugParamSchema, body: reservarCitaBodySchema }),
  PublicController.reservarCita
);

// 3.1 Consulta pública de sedes activas
router.get(
  '/:slug/sedes',
  generalApiLimiter,
  validateRequest({ params: slugParamSchema }),
  SedeController.getPublicSedes
);

// 4. Consulta pública de información de la barbería por slug dinámico (máx. 100 req / 1 min por IP + validación Zod)
router.get(
  '/:slug',
  generalApiLimiter,
  validateRequest({ params: slugParamSchema }),
  PublicController.getBarberiaBySlug
);

export default router;

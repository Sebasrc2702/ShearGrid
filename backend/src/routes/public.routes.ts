import { Router } from 'express';
import { PublicController } from '../controllers/public.controller';

const router = Router();

// 1. Validación y confirmación de la cita mediante enlace/token de correo (ruta específica)
router.get('/confirmar/:token', PublicController.confirmarReserva);

// 2. Consulta de bloques de horas disponibles por barbero y fecha
router.get('/:slug/disponibilidad', PublicController.getDisponibilidad);

// 3. Envío de formulario público de reserva preliminar
router.post('/:slug/reservar', PublicController.reservarCita);

// 4. Consulta pública de información de la barbería por slug dinámico
router.get('/:slug', PublicController.getBarberiaBySlug);

export default router;

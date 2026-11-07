import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { reservaConfirmacionLimiter } from '../middlewares/security.middleware';

const router = Router();

// POST /api/v1/auth/login - Inicio de sesión protegido contra fuerza bruta
router.post('/login', reservaConfirmacionLimiter, AuthController.login);

// POST /api/v1/auth/register - Registro de usuario protegido contra spam
router.post('/register', reservaConfirmacionLimiter, AuthController.register);

// GET /api/v1/auth/verify/:id - Comprobación de estado del usuario
router.get('/verify/:id', AuthController.verifyStatus);

export default router;

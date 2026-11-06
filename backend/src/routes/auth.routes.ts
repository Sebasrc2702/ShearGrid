import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';

const router = Router();

// POST /api/v1/auth/login - Inicio de sesión
router.post('/login', AuthController.login);

// POST /api/v1/auth/register - Registro de usuario
router.post('/register', AuthController.register);

// GET /api/v1/auth/verify/:id - Comprobación de estado del usuario
router.get('/verify/:id', AuthController.verifyStatus);

export default router;

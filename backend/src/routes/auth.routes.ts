import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticateToken } from '../middlewares/auth.middleware';
import { reservaConfirmacionLimiter } from '../middlewares/security.middleware';

const router = Router();

// POST /api/v1/auth/login - Inicio de sesión protegido contra fuerza bruta
router.post('/login', reservaConfirmacionLimiter, AuthController.login);

// POST /api/v1/auth/register - Registro público deshabilitado (responde 403)
router.post('/register', reservaConfirmacionLimiter, AuthController.register);

// GET /api/v1/auth/verify/:id - Estado del usuario de la sesión y renovación de su token
router.get('/verify/:id', authenticateToken, AuthController.verifyStatus);

// GET /api/v1/auth/google/url - URL de consentimiento de Google Calendar para el usuario autenticado
router.get('/google/url', authenticateToken, AuthController.googleAuthUrl);

// GET /auth/google/callback - Recepción del código OAuth 2.0 (validado con el state firmado)
router.get('/google/callback', AuthController.googleCallback);

// GET /auth/google - Ruta anterior sin sesión: solo redirige de vuelta al panel
router.get('/google', AuthController.googleAuthLegacy);

export default router;

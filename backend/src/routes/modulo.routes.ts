import { Router } from 'express';
import { ModuloController } from '../controllers/modulo.controller';
import { authenticateToken } from '../middlewares/auth.middleware';

const router = Router();

// GET /api/v1/modulos - Listar módulos con sus opciones (requiere sesión)
router.get('/', authenticateToken, ModuloController.getAll);

export default router;

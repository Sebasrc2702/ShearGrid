import { Router } from 'express';
import { ModuloController } from '../controllers/modulo.controller';

const router = Router();

// GET /api/v1/modulos - Listar módulos con sus opciones
router.get('/', ModuloController.getAll);

export default router;

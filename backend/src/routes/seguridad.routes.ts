import { Router } from 'express';
import { SeguridadController } from '../controllers/seguridad.controller';

const router = Router();

// Usuarios CRUD
router.get('/usuarios', SeguridadController.getUsuarios);
router.post('/usuarios', SeguridadController.createUsuario);
router.put('/usuarios/:id', SeguridadController.updateUsuario);
router.delete('/usuarios/:id', SeguridadController.deleteUsuario);

// Roles
router.get('/roles', SeguridadController.getRoles);
router.post('/roles', SeguridadController.createRol);

// Matriz de permisos
router.get('/permisos', SeguridadController.getPermisos);
router.put('/permisos', SeguridadController.updatePermiso);

// Opciones del sistema (Control de Opciones)
router.get('/opciones', SeguridadController.getOpciones);
router.post('/opciones', SeguridadController.createOpcion);
router.put('/opciones/:id/toggle', SeguridadController.toggleOpcion);

// Módulos del sistema
router.get('/modulos', SeguridadController.getModulos);
router.post('/modulos', SeguridadController.createModulo);

export default router;

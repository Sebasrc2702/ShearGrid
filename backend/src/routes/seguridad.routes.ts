import { Router } from 'express';
import { SeguridadController } from '../controllers/seguridad.controller';
import { authenticateToken, tenantContext } from '../middlewares/auth.middleware';

const router = Router();

// Proteger todas las rutas de seguridad con autenticación y contexto de tenant
router.use(authenticateToken);
router.use(tenantContext);

// Usuarios CRUD (con aislamiento multi-tenant)
router.get('/usuarios', SeguridadController.getUsuarios);
router.post('/usuarios', SeguridadController.createUsuario);
router.put('/usuarios/:id', SeguridadController.updateUsuario);
router.delete('/usuarios/:id', SeguridadController.deleteUsuario);

// Roles
router.get('/roles', SeguridadController.getRoles);
router.post('/roles', SeguridadController.createRol);

// Matriz de permisos (rutas directas y anidadas para evitar 404)
router.get('/permisos', SeguridadController.getPermisos);
router.get('/roles/permisos', SeguridadController.getPermisos);
router.put('/permisos', SeguridadController.updatePermiso);
router.put('/roles/:id_rol/opciones/:id_opcion/permisos', SeguridadController.updatePermisoPorParams);

// Opciones del sistema (Control de Opciones)
router.get('/opciones', SeguridadController.getOpciones);
router.post('/opciones', SeguridadController.createOpcion);
router.put('/opciones/:id/toggle', SeguridadController.toggleOpcion);

// Módulos del sistema
router.get('/modulos', SeguridadController.getModulos);
router.post('/modulos', SeguridadController.createModulo);

export default router;

import { Router } from 'express';
import { SeguridadController } from '../controllers/seguridad.controller';
import { authenticateToken, tenantContext, requireRole } from '../middlewares/auth.middleware';

const router = Router();

// Todas las rutas de seguridad exigen sesión y contexto de barbería
router.use(authenticateToken);
router.use(tenantContext);

// Gestión de usuarios: dueños/administradores (solo dentro de su barbería) y SUPERADMIN
const gestionUsuarios = requireRole(['SUPERADMIN', 'OWNER', 'ADMIN']);
// Roles, permisos, opciones y módulos son globales (compartidos por todas las barberías)
const soloSuperAdmin = requireRole(['SUPERADMIN']);

// Usuarios CRUD (con aislamiento multi-tenant)
router.get('/usuarios', gestionUsuarios, SeguridadController.getUsuarios);
router.post('/usuarios', gestionUsuarios, SeguridadController.createUsuario);
router.put('/usuarios/:id', gestionUsuarios, SeguridadController.updateUsuario);
router.patch('/usuarios/:id/estado', gestionUsuarios, SeguridadController.updateUsuarioEstado);
router.delete('/usuarios/:id', gestionUsuarios, SeguridadController.deleteUsuario);

// Roles
router.get('/roles', gestionUsuarios, SeguridadController.getRoles);
router.post('/roles', soloSuperAdmin, SeguridadController.createRol);
router.put('/roles/:id', soloSuperAdmin, SeguridadController.updateRol);

// Matriz de permisos (rutas directas y anidadas para evitar 404)
router.get('/permisos', gestionUsuarios, SeguridadController.getPermisos);
router.get('/roles/permisos', gestionUsuarios, SeguridadController.getPermisos);
router.put('/permisos', soloSuperAdmin, SeguridadController.updatePermiso);
router.put(
  '/roles/:id_rol/opciones/:id_opcion/permisos',
  soloSuperAdmin,
  SeguridadController.updatePermisoPorParams
);
router.put(
  '/roles/:id_rol/opciones/:id_opcion/asignacion',
  soloSuperAdmin,
  SeguridadController.updateOpcionAsignacion
);
router.put(
  '/roles/:id_rol/modulos/:id_modulo/asignacion',
  soloSuperAdmin,
  SeguridadController.updateModuloAsignacion
);
router.put(
  '/roles/:id_rol/asignaciones',
  soloSuperAdmin,
  SeguridadController.updateRolAsignacionesBulk
);

// Opciones del sistema (Control de Opciones)
router.get('/opciones', soloSuperAdmin, SeguridadController.getOpciones);
router.post('/opciones', soloSuperAdmin, SeguridadController.createOpcion);
router.put('/opciones/:id', soloSuperAdmin, SeguridadController.updateOpcion);
router.put('/opciones/:id/toggle', soloSuperAdmin, SeguridadController.toggleOpcion);

// Módulos del sistema
router.get('/modulos', soloSuperAdmin, SeguridadController.getModulos);
router.post('/modulos', soloSuperAdmin, SeguridadController.createModulo);
router.put('/modulos/:id', soloSuperAdmin, SeguridadController.updateModulo);

export default router;

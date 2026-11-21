import { Request, Response } from 'express';
import { ModuloModel } from '../models/modulo.model';

export class ModuloController {
  /**
   * GET /api/v1/modulos
   * Devuelve la lista estructurada de módulos del sistema con sus opciones correspondientes.
   * Un usuario normal solo ve las opciones de su propio rol; el SUPERADMIN puede consultar cualquiera.
   */
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const esSuperAdmin = req.user?.rol?.toUpperCase() === 'SUPERADMIN';

      let includeInactive = false;
      let idRol: number | undefined = req.user?.idRol;

      if (esSuperAdmin) {
        includeInactive = req.query.all === 'true';
        if (req.query.id_rol !== undefined && req.query.id_rol !== null && String(req.query.id_rol).trim() !== '') {
          const idRolParam = parseInt(req.query.id_rol as string, 10);
          if (isNaN(idRolParam)) {
            res.status(400).json({ success: false, message: 'id_rol debe ser un valor numérico entero válido' });
            return;
          }
          idRol = idRolParam;
        }
      } else if (!idRol) {
        // Sin rol asignado no hay opciones que mostrar
        res.status(200).json({ success: true, data: [] });
        return;
      }

      const modulos = await ModuloModel.findAllWithOpciones(includeInactive, idRol);
      res.status(200).json({
        success: true,
        data: modulos,
      });
    } catch (error) {
      console.error('❌ [ModuloController.getAll] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor al consultar los módulos y opciones del sistema',
      });
    }
  }
}

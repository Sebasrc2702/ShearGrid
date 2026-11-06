import { Request, Response } from 'express';
import { ModuloModel } from '../models/modulo.model';

export class ModuloController {
  /**
   * GET /api/v1/modulos
   * Devuelve la lista estructurada de módulos del sistema con sus opciones correspondientes.
   */
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const includeInactive = req.query.all === 'true';
      const idRolParam = req.query.id_rol ? parseInt(req.query.id_rol as string, 10) : undefined;
      const idRol = (idRolParam && !isNaN(idRolParam)) ? idRolParam : undefined;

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

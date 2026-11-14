import { Request, Response } from 'express';
import { NegocioModel } from '../models/negocio.model';
import { pool } from '../config/db';
import { esHoraValida, toMinutes } from '../services/agenda.service';
import { resolveUploadedFileUrl } from '../middlewares/upload.middleware';

async function resolveTenantId(req: Request): Promise<string | null> {
  if (req.user?.rol?.toUpperCase() !== 'SUPERADMIN') {
    return req.user?.tenantId || null;
  }

  let tenantId =
    req.tenantId ||
    (req.headers['x-tenant-id'] as string) ||
    (req.query.tenant_id as string) ||
    null;

  if (!tenantId) {
    const { rows } = await pool.query('SELECT id FROM tenants ORDER BY created_at ASC LIMIT 1');
    if (rows[0]) {
      tenantId = rows[0].id;
    }
  }
  return tenantId;
}

function buildPublicUploadUrl(req: Request, folder: 'logos' | 'banners', filename: string): string {
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.get('host') || `localhost:${process.env.PORT || 3001}`;
  return `${protocol}://${host}/uploads/${folder}/${filename}`;
}

export class NegocioController {
  static async getInfo(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({
          success: false,
          message: 'No se encontró una barbería asociada para consultar.',
        });
        return;
      }

      const userRole = (req.user?.rol || '').toUpperCase();
      const filterBarberoId = userRole === 'BARBER' ? String(req.user?.sub || '') : undefined;

      const tenant = await NegocioModel.getTenantInfo(tenantId);
      const horarios = await NegocioModel.getHorarios(tenantId, filterBarberoId);
      const barberos = await NegocioModel.getBarberos(tenantId, filterBarberoId);

      res.status(200).json({
        success: true,
        data: tenant,
        horarios,
        barberos,
      });
    } catch (error) {
      console.error('❌ [NegocioController.getInfo] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al consultar la configuración de la barbería',
      });
    }
  }

  static async updateInfo(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({
          success: false,
          message: 'No se encontró una barbería asociada para actualizar.',
        });
        return;
      }

      const payload = { ...req.body };
      if (req.file) {
        payload.logo_url = await resolveUploadedFileUrl(req, 'logos', req.file);
      }

      const actualizado = await NegocioModel.updateTenantInfo(tenantId, payload);
      res.status(200).json({
        success: true,
        message: 'Datos de la barbería actualizados exitosamente',
        data: actualizado,
      });
    } catch (error) {
      console.error('❌ [NegocioController.updateInfo] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al actualizar datos de la barbería',
      });
    }
  }

  /**
   * POST /api/v1/negocio/logo
   * Recibe el logo cuadrado/circular con Multer y actualiza tenants.logo_url
   */
  static async uploadLogo(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({
          success: false,
          message: 'No se encontró una barbería asociada para subir el logo.',
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se recibió ningún archivo de imagen válido para el logo.',
        });
        return;
      }

      const publicLogoUrl = await resolveUploadedFileUrl(req, 'logos', req.file);

      const { rows } = await pool.query(
        `UPDATE tenants
         SET logo_url = $1,
             updated_at = clock_timestamp()
         WHERE id = $2
         RETURNING id, nombre_comercial, slug_url, estado_cuenta, logo_url, banner_url, direccion, telefono, descripcion, updated_at`,
        [publicLogoUrl, tenantId]
      );

      res.status(200).json({
        success: true,
        message: 'Logo de la barbería subido y actualizado exitosamente.',
        data: rows[0],
        logo_url: publicLogoUrl,
      });
    } catch (error: any) {
      console.error('❌ [NegocioController.uploadLogo] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error interno al guardar el logo de la barbería.',
      });
    }
  }

  /**
   * POST /api/v1/negocio/banner
   * Recibe la portada panorámica con Multer y actualiza tenants.banner_url
   */
  static async uploadBanner(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({
          success: false,
          message: 'No se encontró una barbería asociada para subir el banner.',
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se recibió ningún archivo de imagen válido para el banner.',
        });
        return;
      }

      const publicBannerUrl = await resolveUploadedFileUrl(req, 'banners', req.file);

      const { rows } = await pool.query(
        `UPDATE tenants
         SET banner_url = $1,
             updated_at = clock_timestamp()
         WHERE id = $2
         RETURNING id, nombre_comercial, slug_url, estado_cuenta, logo_url, banner_url, direccion, telefono, descripcion, updated_at`,
        [publicBannerUrl, tenantId]
      );

      res.status(200).json({
        success: true,
        message: 'Banner de portada subido y actualizado exitosamente.',
        data: rows[0],
        banner_url: publicBannerUrl,
      });
    } catch (error: any) {
      console.error('❌ [NegocioController.uploadBanner] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error interno al guardar el banner de la barbería.',
      });
    }
  }

  static async saveHorario(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        res.status(400).json({
          success: false,
          message: 'No se encontró una barbería asociada para asignar horarios.',
        });
        return;
      }

      const userRole = (req.user?.rol || '').toUpperCase();
      let targetUsuarioId = req.body.usuario_id;

      // Si es un barbero, aislar estrictamente para que solo configure su propio horario
      if (userRole === 'BARBER') {
        targetUsuarioId = String(req.user?.sub);
      }

      const { dia_semana, hora_inicio, hora_fin, pausa_inicio, pausa_fin } = req.body;
      if (!targetUsuarioId || dia_semana === undefined || !hora_inicio || !hora_fin) {
        res.status(400).json({
          success: false,
          message: 'Todos los campos de horario son requeridos',
        });
        return;
      }

      // dia_semana: 1 = lunes … 6 = sábado; el domingo se guarda como 7 (o 0 en datos antiguos)
      const dia = Number(dia_semana);
      if (!Number.isInteger(dia) || dia < 0 || dia > 7) {
        res.status(400).json({ success: false, message: 'El día de la semana no es válido.' });
        return;
      }
      if (!esHoraValida(hora_inicio) || !esHoraValida(hora_fin) || toMinutes(hora_inicio) >= toMinutes(hora_fin)) {
        res.status(400).json({
          success: false,
          message: 'Las horas de la jornada no son válidas: el inicio debe ser anterior al fin.',
        });
        return;
      }
      if (pausa_inicio || pausa_fin) {
        const pausaValida =
          esHoraValida(pausa_inicio) &&
          esHoraValida(pausa_fin) &&
          toMinutes(pausa_inicio) < toMinutes(pausa_fin) &&
          toMinutes(pausa_inicio) >= toMinutes(hora_inicio) &&
          toMinutes(pausa_fin) <= toMinutes(hora_fin);
        if (!pausaValida) {
          res.status(400).json({
            success: false,
            message: 'La pausa debe tener inicio y fin, y estar dentro de la jornada.',
          });
          return;
        }
      }

      const horario = await NegocioModel.saveHorario(tenantId, {
        usuario_id: targetUsuarioId,
        dia_semana: dia,
        hora_inicio,
        hora_fin,
        pausa_inicio: pausa_inicio || null,
        pausa_fin: pausa_fin || null,
      });

      if (!horario) {
        res.status(404).json({
          success: false,
          message: 'El profesional indicado no pertenece a tu barbería.',
        });
        return;
      }

      res.status(201).json({
        success: true,
        message: 'Horario guardado correctamente',
        data: horario,
      });
    } catch (error) {
      console.error('❌ [NegocioController.saveHorario] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al guardar horario de barbero',
      });
    }
  }

  static async deleteHorario(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = await resolveTenantId(req);
      const { id } = req.params;
      const userRole = (req.user?.rol || '').toUpperCase();

      if (!tenantId || !id) {
        res.status(400).json({
          success: false,
          message: 'Se requiere barbería e identificador de jornada válidos.',
        });
        return;
      }

      // Si es rol BARBER, validar que el horario le pertenezca a él antes de eliminar
      if (userRole === 'BARBER') {
        const { rows: hCheck } = await pool.query(
          'SELECT id FROM horarios_barbero WHERE id = $1 AND usuario_id = $2 AND tenant_id = $3',
          [id, req.user?.sub, tenantId]
        );
        if (hCheck.length === 0) {
          res.status(403).json({
            success: false,
            message: 'No tienes autorización para eliminar horarios de otros profesionales.',
          });
          return;
        }
      }

      const deleted = await NegocioModel.deleteHorario(tenantId, id);
      if (!deleted) {
        res.status(404).json({
          success: false,
          message: 'Jornada no encontrada o no pertenece a su barbería.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Jornada semanal eliminada correctamente.',
      });
    } catch (error) {
      console.error('❌ [NegocioController.deleteHorario] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al eliminar la jornada semanal.',
      });
    }
  }
}

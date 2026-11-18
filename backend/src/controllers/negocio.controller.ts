import { Request, Response } from 'express';
import { NegocioModel } from '../models/negocio.model';
import { AdminModel } from '../models/admin.model';
import { SeguridadModel } from '../models/seguridad.model';
import { signToken } from '../utils/jwt';
import { pool } from '../config/db';
import { esHoraValida, toMinutes } from '../services/agenda.service';
import { resolveUploadedFileUrl } from '../middlewares/upload.middleware';
import { esRolAdministrativo } from '../utils/roles';

async function resolveTenantId(req: Request): Promise<string | null> {
  if (req.user?.rol?.toUpperCase() !== 'SUPERADMIN') {
    if (req.user?.tenantId) {
      return req.user.tenantId;
    }
    if (req.user?.sub) {
      const { rows } = await pool.query('SELECT tenant_id::text AS tenant_id FROM usuarios WHERE id::text = $1 LIMIT 1', [
        String(req.user.sub),
      ]);
      if (rows[0]?.tenant_id) {
        return rows[0].tenant_id;
      }
    }
    return null;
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

export class NegocioController {
  static async getInfo(req: Request, res: Response): Promise<void> {
    try {
      const userRole = (req.user?.rol || '').toUpperCase();
      const tenantId = await resolveTenantId(req);
      if (!tenantId) {
        if (userRole === 'OWNER' || userRole === 'ADMIN') {
          res.status(200).json({
            success: true,
            sinBarberia: true,
            data: null,
            horarios: [],
            barberos: [],
          });
          return;
        }
        res.status(400).json({
          success: false,
          message: 'No se encontró una barbería asociada para consultar.',
        });
        return;
      }

      const esAdmin = esRolAdministrativo(req.user?.rol, req.user?.idRol);
      const currentUserId = req.user?.sub ? String(req.user.sub) : '';

      // Seguridad estricta: si el rol NO es administrativo (ADMIN/OWNER/SUPERADMIN),
      // filtrar obligatoriamente por el ID del barbero autenticado en SQL.
      if (!esAdmin && !currentUserId) {
        res.status(403).json({
          success: false,
          message: 'No se pudo verificar la identidad del profesional autenticado.',
        });
        return;
      }

      const filterBarberoId = esAdmin ? undefined : currentUserId;

      const tenant = await NegocioModel.getTenantInfo(tenantId);
      const horarios = await NegocioModel.getHorarios(tenantId, filterBarberoId);
      const barberos = await NegocioModel.getBarberos(tenantId, filterBarberoId);

      res.status(200).json({
        success: true,
        sinBarberia: false,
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

  /**
   * POST /api/v1/negocio/registrar-barberia
   * Autoregistro único de barbería para un usuario con rol OWNER / ADMIN que aún no tiene barbería asociada.
   * Crea el registro en `tenants` (visible de inmediato en Superadmin), vincula `tenant_id` al usuario
   * y emite un nuevo JWT actualizado para que la opción "Registrar mi Barbería" desaparezca permanentemente.
   */
  static async registrarMiBarberia(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.sub ? String(req.user.sub) : null;
      const userRole = (req.user?.rol || '').toUpperCase();

      if (!userId || !['OWNER', 'ADMIN'].includes(userRole)) {
        res.status(403).json({
          success: false,
          message: 'Solo los usuarios con rol de Administrador (Owner) pueden registrar su barbería.',
        });
        return;
      }

      // Verificar en base de datos que el usuario NO tenga ya una barbería asociada (Onboarding único)
      const { rows: userRows } = await pool.query(
        'SELECT id::text AS id, tenant_id::text AS tenant_id FROM usuarios WHERE id::text = $1 LIMIT 1',
        [userId]
      );
      if (!userRows[0]) {
        res.status(404).json({
          success: false,
          message: 'No se encontró la cuenta del usuario autenticado.',
        });
        return;
      }

      if (userRows[0].tenant_id) {
        res.status(409).json({
          success: false,
          message: 'Ya tienes una barbería registrada en tu cuenta. Utiliza "Perfil de Barbería" para actualizar tus datos.',
        });
        return;
      }

      const {
        nombre_comercial,
        slug_url,
        direccion,
        telefono,
        descripcion,
        logo_url,
        banner_url,
      } = req.body;

      if (!nombre_comercial || !String(nombre_comercial).trim() || !slug_url || !String(slug_url).trim()) {
        res.status(400).json({
          success: false,
          message: 'El nombre comercial y el slug URL son obligatorios para registrar tu barbería.',
        });
        return;
      }

      const cleanSlug = String(slug_url)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

      if (!cleanSlug) {
        res.status(400).json({
          success: false,
          message: 'El slug URL proporcionado no es válido.',
        });
        return;
      }

      const { rows: existingSlugRows } = await pool.query(
        'SELECT id FROM tenants WHERE LOWER(slug_url) = LOWER($1) LIMIT 1',
        [cleanSlug]
      );
      if (existingSlugRows.length > 0) {
        res.status(409).json({
          success: false,
          message: `El enlace público "/${cleanSlug}" ya está en uso por otra barbería. Por favor elige otro slug.`,
        });
        return;
      }

      // Crear el tenant en PostgreSQL y vincular automáticamente el tenant_id a este usuario OWNER
      const nuevoTenant = await AdminModel.createTenant({
        nombre_comercial: String(nombre_comercial).trim(),
        slug_url: cleanSlug,
        direccion: direccion ? String(direccion).trim() : '',
        telefono: telefono ? String(telefono).trim() : '',
        descripcion: descripcion ? String(descripcion).trim() : '',
        logo_url: logo_url ? String(logo_url).trim() : null,
        banner_url: banner_url ? String(banner_url).trim() : null,
        estado_cuenta: 'ACTIVO',
        admin_usuario_id: userId,
      });

      // Emitir JWT renovado con el nuevo tenantId para actualizar la sesión de inmediato
      const updatedUser = await SeguridadModel.getUsuarioById(userId);
      const newToken = signToken({
        sub: userId,
        tenantId: nuevoTenant.id,
        rol: updatedUser?.rol || req.user?.rol || 'OWNER',
        idRol: Number(updatedUser?.id_rol || req.user?.idRol || 2),
        nombre: updatedUser?.nombre_completo || req.user?.nombre || '',
        correo: updatedUser?.correo || req.user?.correo || '',
      });

      res.status(201).json({
        success: true,
        message: '¡Tu barbería ha sido registrada exitosamente y vinculada a tu cuenta!',
        data: nuevoTenant,
        token: newToken,
        usuario: updatedUser
          ? {
              ...updatedUser,
              tenant_id: nuevoTenant.id,
              token: newToken,
            }
          : undefined,
      });
    } catch (error: any) {
      console.error('❌ [NegocioController.registrarMiBarberia] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error interno al registrar la barbería.',
      });
    }
  }

  /**
   * POST /api/v1/negocio/upload/logo
   * Sube un archivo de logo directamente a Supabase Storage durante el modal de autoregistro o edición
   */
  static async uploadOnboardingLogo(req: Request, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se recibió ningún archivo de imagen válido para el logo.',
        });
        return;
      }

      const publicLogoUrl = await resolveUploadedFileUrl(req, 'logos', req.file);
      res.status(200).json({
        success: true,
        message: 'Logo subido exitosamente a Supabase Storage.',
        logo_url: publicLogoUrl,
      });
    } catch (error: any) {
      console.error('❌ [NegocioController.uploadOnboardingLogo] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error al subir el logo a Supabase Storage.',
      });
    }
  }

  /**
   * POST /api/v1/negocio/upload/banner
   * Sube un archivo de banner directamente a Supabase Storage durante el modal de autoregistro o edición
   */
  static async uploadOnboardingBanner(req: Request, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se recibió ningún archivo de imagen válido para el banner.',
        });
        return;
      }

      const publicBannerUrl = await resolveUploadedFileUrl(req, 'banners', req.file);
      res.status(200).json({
        success: true,
        message: 'Banner subido exitosamente a Supabase Storage.',
        banner_url: publicBannerUrl,
      });
    } catch (error: any) {
      console.error('❌ [NegocioController.uploadOnboardingBanner] Error:', error);
      res.status(500).json({
        success: false,
        message: error?.message || 'Error al subir el banner a Supabase Storage.',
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

      const esAdmin = esRolAdministrativo(req.user?.rol, req.user?.idRol);
      let targetUsuarioId = req.body.usuario_id;

      // Si NO es rol administrativo, aislar estrictamente para que solo configure su propio horario
      if (!esAdmin) {
        targetUsuarioId = String(req.user?.sub);
      }

      const { dia_semana, dias_semana, hora_inicio, hora_fin, pausa_inicio, pausa_fin } = req.body;
      const diasArray: number[] =
        Array.isArray(dias_semana) && dias_semana.length > 0
          ? dias_semana.map(Number)
          : dia_semana !== undefined
          ? [Number(dia_semana)]
          : [];

      if (!targetUsuarioId || diasArray.length === 0 || !hora_inicio || !hora_fin) {
        res.status(400).json({
          success: false,
          message: 'Debe especificar el profesional, al menos un día y las horas de inicio y fin.',
        });
        return;
      }

      for (const dia of diasArray) {
        if (!Number.isInteger(dia) || dia < 0 || dia > 7) {
          res.status(400).json({ success: false, message: `El día ${dia} de la semana no es válido.` });
          return;
        }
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
            message: 'La franja de descanso o almuerzo debe tener inicio y fin, y situarse dentro de la jornada laboral.',
          });
          return;
        }
      }

      const resultados = [];
      for (const dia of diasArray) {
        const horario = await NegocioModel.saveHorario(tenantId, {
          usuario_id: targetUsuarioId,
          dia_semana: dia,
          hora_inicio,
          hora_fin,
          pausa_inicio: pausa_inicio || null,
          pausa_fin: pausa_fin || null,
        });
        if (horario) {
          resultados.push(horario);
        }
      }

      if (resultados.length === 0) {
        res.status(404).json({
          success: false,
          message: 'El profesional indicado no pertenece a tu barbería.',
        });
        return;
      }

      res.status(201).json({
        success: true,
        message: `Jornada guardada correctamente para ${resultados.length} día(s).`,
        data: resultados.length === 1 ? resultados[0] : resultados,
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

      // Si NO es rol administrativo, validar que el horario le pertenezca a él antes de eliminar
      if (!esRolAdministrativo(req.user?.rol, req.user?.idRol)) {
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

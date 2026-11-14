import multer, { FileFilterCallback } from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { Request, Response, NextFunction } from 'express';

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

// En entornos serverless (Vercel) el sistema de archivos raíz es de solo lectura.
// Usamos el directorio temporal del sistema operativo (os.tmpdir()) que sí permite escritura.
export const UPLOADS_ROOT_DIR = isServerless
  ? path.join(os.tmpdir(), 'barberflow_uploads')
  : path.resolve(process.cwd(), 'uploads');

export const LOGOS_UPLOAD_DIR = path.join(UPLOADS_ROOT_DIR, 'logos');
export const BANNERS_UPLOAD_DIR = path.join(UPLOADS_ROOT_DIR, 'banners');
export const SERVICIOS_UPLOAD_DIR = path.join(UPLOADS_ROOT_DIR, 'servicios');

// Creación segura de directorios: envuelta en try/catch para que NUNCA tumbe el arranque del servidor
for (const dir of [LOGOS_UPLOAD_DIR, BANNERS_UPLOAD_DIR, SERVICIOS_UPLOAD_DIR]) {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch (err) {
    console.warn(`⚠️ [Uploads] No se pudo crear el directorio de subida (${dir}):`, err);
  }
}

const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function createDiskStorage(targetDir: string, prefix: 'logo' | 'banner' | 'servicio') {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      try {
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        cb(null, targetDir);
      } catch (err: any) {
        console.warn(`⚠️ [Uploads] Error al crear destino ${targetDir}, usando fallback temporal:`, err);
        const fallback = path.join(os.tmpdir(), 'barberflow_uploads');
        try {
          if (!fs.existsSync(fallback)) {
            fs.mkdirSync(fallback, { recursive: true });
          }
          cb(null, fallback);
        } catch (fallbackErr: any) {
          cb(fallbackErr, targetDir);
        }
      }
    },
    filename: (req: Request, file, cb) => {
      const rawTenantId =
        req.tenantId ||
        req.user?.tenantId ||
        (req.headers['x-tenant-id'] as string) ||
        'global';
      const safeTenantId = String(rawTenantId).replace(/[^a-zA-Z0-9_-]/g, '');
      const ext = path.extname(file.originalname).toLowerCase() || '.webp';
      const uniqueName = `${prefix}-${safeTenantId}-${Date.now()}${ext}`;
      cb(null, uniqueName);
    },
  });
}

const fileFilter = (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Formato no permitido. Sube únicamente imágenes PNG, JPG o WEBP.'));
  }
};

export const logoUpload = multer({
  storage: createDiskStorage(LOGOS_UPLOAD_DIR, 'logo'),
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

export const bannerUpload = multer({
  storage: createDiskStorage(BANNERS_UPLOAD_DIR, 'banner'),
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

export const servicioUpload = multer({
  storage: createDiskStorage(SERVICIOS_UPLOAD_DIR, 'servicio'),
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

function createSingleUploadMiddleware(uploader: multer.Multer, fieldName: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const singleUpload = uploader.single(fieldName);
    singleUpload(req, res, (err: any) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({
            success: false,
            message: 'La imagen excede el tamaño máximo permitido de 5 MB.',
          });
          return;
        }
        res.status(400).json({
          success: false,
          message: `Error al procesar el archivo: ${err.message}`,
        });
        return;
      }

      if (err) {
        res.status(400).json({
          success: false,
          message: err.message || 'Error al validar la imagen subida.',
        });
        return;
      }

      next();
    });
  };
}

export const uploadLogoMiddleware = createSingleUploadMiddleware(logoUpload, 'logo');
export const uploadBannerMiddleware = createSingleUploadMiddleware(bannerUpload, 'banner');
export const uploadServicioImagenMiddleware = createSingleUploadMiddleware(servicioUpload, 'imagen');

/**
 * Sube el archivo procesado por Multer a un bucket público de Supabase Storage
 * si SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (o SUPABASE_KEY) están configuradas.
 * Si no están configuradas o la subida remota falla, retorna la URL pública del servidor.
 */
export async function resolveUploadedFileUrl(
  req: Request,
  folder: 'logos' | 'banners' | 'servicios',
  file: Express.Multer.File
): Promise<string> {
  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const bucketName = (process.env.SUPABASE_STORAGE_BUCKET || 'barberflow-public').trim();

  if (supabaseUrl && supabaseKey && file.path && fs.existsSync(file.path)) {
    try {
      const fileBuffer = fs.readFileSync(file.path);
      const objectPath = `${folder}/${file.filename}`;
      const uploadEndpoint = `${supabaseUrl}/storage/v1/object/${bucketName}/${objectPath}`;

      const uploadRes = await fetch(uploadEndpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${supabaseKey}`,
          apikey: supabaseKey,
          'Content-Type': file.mimetype || 'application/octet-stream',
          'x-upsert': 'true',
        },
        body: fileBuffer,
      });

      if (uploadRes.ok) {
        return `${supabaseUrl}/storage/v1/object/public/${bucketName}/${objectPath}`;
      } else {
        const errText = await uploadRes.text().catch(() => '');
        console.warn(
          `⚠️ [Supabase Storage] Respuesta HTTP ${uploadRes.status} al subir ${objectPath} (${errText}). Usando URL local de respaldo.`
        );
      }
    } catch (err) {
      console.warn('⚠️ [Supabase Storage] No se pudo subir al bucket remoto, usando URL local:', err);
    }
  }

  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.get('host') || `localhost:${process.env.PORT || 3001}`;
  return `${protocol}://${host}/uploads/${folder}/${file.filename}`;
}

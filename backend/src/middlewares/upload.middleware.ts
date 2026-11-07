import multer, { FileFilterCallback } from 'multer';
import path from 'path';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';

// Carpetas públicas de almacenamiento: backend/uploads/logos, banners y servicios
export const LOGOS_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/logos');
export const BANNERS_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/banners');
export const SERVICIOS_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/servicios');

for (const dir of [LOGOS_UPLOAD_DIR, BANNERS_UPLOAD_DIR, SERVICIOS_UPLOAD_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function createDiskStorage(targetDir: string, prefix: 'logo' | 'banner' | 'servicio') {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      cb(null, targetDir);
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

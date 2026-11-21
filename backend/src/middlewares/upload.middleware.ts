import multer, { FileFilterCallback } from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import dotenv from 'dotenv';
import { Request, Response, NextFunction } from 'express';
import { pool } from '../config/db';

function ensureSupabaseEnvVarsLoaded(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../.env'),
    path.resolve(process.cwd(), 'backend/.env'),
    path.resolve(__dirname, '../../../.env'),
    path.resolve(__dirname, '../../.env'),
  ];

  for (const envPath of candidates) {
    try {
      if (fs.existsSync(envPath)) {
        const parsed = dotenv.parse(fs.readFileSync(envPath));
        for (const key of [
          'SUPABASE_URL',
          'SUPABASE_STORAGE_BUCKET',
          'SUPABASE_SERVICE_ROLE_KEY',
          'SUPABASE_KEY',
          'SUPABASE_ANON_KEY',
        ]) {
          if ((!process.env[key] || process.env[key]?.trim() === '') && parsed[key]?.trim()) {
            process.env[key] = parsed[key].trim();
          }
        }
      }
    } catch {
      // ignore read errors
    }
  }
}

ensureSupabaseEnvVarsLoaded();

// Exportados únicamente por compatibilidad con referencias estáticas existentes;
// el almacenamiento de subidas opera 100% en memoria hacia Supabase Storage.
export const UPLOADS_ROOT_DIR = path.join(os.tmpdir(), 'barberflow_uploads');
export const LOGOS_UPLOAD_DIR = path.join(UPLOADS_ROOT_DIR, 'logos');
export const BANNERS_UPLOAD_DIR = path.join(UPLOADS_ROOT_DIR, 'banners');
export const SERVICIOS_UPLOAD_DIR = path.join(UPLOADS_ROOT_DIR, 'servicios');

const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/jfif',
  'image/pjpeg',
  'image/x-png',
];
const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.jfif'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

// Almacenamiento exclusivamente en memoria (RAM) para que NUNCA se guarden archivos
// en carpetas locales del servidor (evitando pérdida de imágenes al reiniciar Render o Vercel).
const memoryStorage = multer.memoryStorage();

const fileFilter = (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
  const mime = (file.mimetype || '').toLowerCase();
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (ALLOWED_MIME_TYPES.includes(mime) || ALLOWED_EXTENSIONS.includes(ext) || mime.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Formato no permitido. Sube imágenes en formato habitual (JPG, PNG o WEBP) sin dimensiones rígidas.'));
  }
};

export const logoUpload = multer({
  storage: memoryStorage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

export const bannerUpload = multer({
  storage: memoryStorage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

export const servicioUpload = multer({
  storage: memoryStorage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

export const sedeUpload = multer({
  storage: memoryStorage,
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
export const uploadSedeImagenMiddleware = createSingleUploadMiddleware(sedeUpload, 'imagen');

let bucketProvisioned = false;

/**
 * Garantiza que el bucket público exista en Supabase Storage (storage.buckets)
 * junto con sus políticas públicas de lectura/escritura en storage.objects.
 */
async function ensureSupabaseBucketReady(bucketName: string): Promise<void> {
  if (bucketProvisioned) return;
  try {
    await pool.query(
      `INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
       VALUES ($1, $1, true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/jfif', 'image/pjpeg', 'image/x-png'])
       ON CONFLICT (id) DO UPDATE SET public = true`,
      [bucketName]
    );
    bucketProvisioned = true;
  } catch (err: any) {
    console.warn(`⚠️ [Storage Diagnostic] No se pudo verificar storage.buckets automáticamente: ${err?.message || err}`);
  }
}

/**
 * Resuelve la URL base del proyecto de Supabase a partir de SUPABASE_URL
 * o extrayendo el project_ref automáticamente desde DATABASE_URL / DIRECT_URL.
 */
function resolveSupabaseUrl(): string {
  const explicitUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  if (explicitUrl) return explicitUrl;

  const dbUrl = process.env.DATABASE_URL || process.env.DIRECT_URL || '';
  const matchPooler = dbUrl.match(/postgres\.([a-z0-9]+)[:@]/i);
  if (matchPooler && matchPooler[1]) {
    return `https://${matchPooler[1]}.supabase.co`;
  }
  const matchDirect = dbUrl.match(/@db\.([a-z0-9]+)\.supabase\.co/i);
  if (matchDirect && matchDirect[1]) {
    return `https://${matchDirect[1]}.supabase.co`;
  }
  return '';
}

/**
 * Sube el archivo en memoria (req.file.buffer) directamente al bucket público de Supabase Storage
 * y retorna SIEMPRE la URL pública absoluta de Supabase.
 * NUNCA escribe archivos en carpetas locales del servidor.
 */
export async function resolveUploadedFileUrl(
  req: Request,
  folder: 'logos' | 'banners' | 'servicios' | 'sedes',
  file: Express.Multer.File
): Promise<string> {
  ensureSupabaseEnvVarsLoaded();
  const supabaseUrl = resolveSupabaseUrl();
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const bucketName = (process.env.SUPABASE_STORAGE_BUCKET || 'barberflow-public').trim();

  const rawTenantId =
    req.params?.id ||
    req.tenantId ||
    req.user?.tenantId ||
    (req.headers['x-tenant-id'] as string) ||
    'global';
  const safeTenantId = String(rawTenantId).replace(/[^a-zA-Z0-9_-]/g, '');
  const ext = path.extname(file.originalname || '').toLowerCase() || '.webp';
  const prefix = folder === 'logos' ? 'logo' : folder === 'banners' ? 'banner' : folder === 'sedes' ? 'sede' : 'servicio';
  const uniqueFilename = `${prefix}-${safeTenantId}-${Date.now()}${ext}`;
  const objectPath = `${folder}/${uniqueFilename}`;

  console.log('================================================================');
  console.log('📦 [Storage Diagnostic] Solicitud de subida de imagen recibida');
  console.log(`📦 [Storage Diagnostic] Modo: MEMORIA -> SUPABASE STORAGE (Escritura local deshabilitada)`);
  console.log(
    `📦 [Storage Diagnostic] Archivo: "${uniqueFilename}" | MIME: "${file.mimetype}" | Tamaño: ${(
      (file.size || file.buffer?.length || 0) / 1024
    ).toFixed(2)} KB`
  );
  console.log(`📦 [Storage Diagnostic] Destino Cloud: ${supabaseUrl || '(sin SUPABASE_URL)'} | Bucket: "${bucketName}" | Ruta: "${objectPath}"`);

  if (!file.buffer || file.buffer.length === 0) {
    console.error('❌ [Storage Diagnostic] Error: El buffer en memoria del archivo está vacío.');
    throw new Error('No se pudo leer el contenido en memoria de la imagen subida.');
  }

  if (!supabaseUrl || !supabaseKey) {
    console.error(
      '❌ [Storage Diagnostic] BLOQUEADO: Faltan credenciales SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY (o SUPABASE_ANON_KEY) en .env. Se rechaza guardado en disco local.'
    );
    throw new Error(
      'Almacenamiento Cloud requerido: Configura SUPABASE_SERVICE_ROLE_KEY (o SUPABASE_ANON_KEY) en tu archivo .env para subir archivos a Supabase Storage (el guardado en carpetas locales está deshabilitado).'
    );
  }

  await ensureSupabaseBucketReady(bucketName);

  const uploadEndpoint = `${supabaseUrl}/storage/v1/object/${bucketName}/${objectPath}`;
  const uploadRes = await fetch(uploadEndpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${supabaseKey}`,
      apikey: supabaseKey,
      'Content-Type': file.mimetype || 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: new Uint8Array(file.buffer),
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => '');
    console.error(
      `❌ [Storage Diagnostic] Error HTTP ${uploadRes.status} desde Supabase Storage al subir "${objectPath}": ${errText}`
    );
    throw new Error(
      `Error al subir la imagen a Supabase Storage (HTTP ${uploadRes.status}). Verifica que SUPABASE_SERVICE_ROLE_KEY o SUPABASE_ANON_KEY sea válida y que el bucket "${bucketName}" sea público.`
    );
  }

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucketName}/${objectPath}`;
  console.log(`✅ [Storage Diagnostic] Subida exitosa en Supabase Storage.`);
  console.log(`🔗 [Storage Diagnostic] URL Pública Absoluta: ${publicUrl}`);
  console.log('================================================================');

  return publicUrl;
}

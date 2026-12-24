import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer, { type FileFilterCallback } from 'multer';
import sharp from 'sharp';
import type { Request } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve backend root reliably in both tsx (src/) and compiled JS (dist/)
const BACKEND_ROOT = path.resolve(__dirname, '../..');
const UPLOADS_ROOT = path.join(BACKEND_ROOT, 'uploads');
const PRODUCT_UPLOAD_DIR = path.join(UPLOADS_ROOT, 'products');
const PRIVATE_VERIFICATION_DIR = path.join(
  BACKEND_ROOT,
  'private_uploads',
  'verifications'
);

// Ensure required upload directories exist on startup
for (const dir of [
  PRODUCT_UPLOAD_DIR,
  path.join(UPLOADS_ROOT, 'services'),
  path.join(UPLOADS_ROOT, 'plants'),
  path.join(UPLOADS_ROOT, 'shops'),
  PRIVATE_VERIFICATION_DIR,
]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export const MAX_ORIGINAL_UPLOAD_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_PROCESSED_SIZE = 100 * 1024; // 100 KB
export const TARGET_DIMENSION = 100; // 100x100 px product thumbnail

export type MediaFolder = 'services' | 'plants' | 'shops';

export interface ProcessedImageResult {
  relativePath: string;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
}

export interface SavedPdfResult {
  fileName: string;
  privatePath: string;
  sizeBytes: number;
}

const memoryStorage = multer.memoryStorage();

const imageFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
): void => {
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
  const allowedMimeTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
  ];

  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (allowedExtensions.includes(ext) || allowedMimeTypes.includes(mime)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        'Invalid file format. Only JPG, JPEG, PNG, and WebP images are accepted.'
      )
    );
  }
};

// Single image uploader (5 MB original file limit)
export const upload = multer({
  storage: memoryStorage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: MAX_ORIGINAL_UPLOAD_SIZE,
  },
});

// Gardener application uploader: required PDF + optional shop logo image
export const uploadGardenerApplication = multer({
  storage: memoryStorage,
  limits: {
    fileSize: MAX_ORIGINAL_UPLOAD_SIZE,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();

    if (file.fieldname === 'verificationDocument') {
      if (ext === '.pdf' || mime === 'application/pdf') {
        cb(null, true);
        return;
      }
      cb(
        new Error(
          'Invalid file format. Verification document must be a PDF (.pdf) file.'
        )
      );
      return;
    }

    if (file.fieldname === 'shopLogo') {
      const allowedExt = ['.jpg', '.jpeg', '.png', '.webp'];
      const allowedMime = [
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/webp',
      ];
      if (allowedExt.includes(ext) || allowedMime.includes(mime)) {
        cb(null, true);
        return;
      }
      cb(
        new Error(
          'Invalid file format. Shop logo must be JPG, JPEG, PNG, or WebP.'
        )
      );
      return;
    }

    cb(new Error('Unexpected upload field.'));
  },
}).fields([
  { name: 'verificationDocument', maxCount: 1 },
  { name: 'shopLogo', maxCount: 1 },
]);

/**
 * Validate and process uploaded product image:
 * - Inspect actual binary format via Sharp (blocks renamed/corrupted files).
 * - Crop & resize to exactly 100x100 px.
 * - Compress to JPEG strictly <= 100 KB.
 */
export const processAndSaveProductImage = async (
  buffer: Buffer
): Promise<ProcessedImageResult> => {
  if (!buffer || buffer.length === 0) {
    throw new Error('No image data received for processing.');
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new Error(
      'Corrupted or invalid image file. The uploaded file is not a readable image.'
    );
  }

  const allowedFormats = ['jpeg', 'png', 'webp'];
  if (!metadata.format || !allowedFormats.includes(metadata.format.toLowerCase())) {
    throw new Error(
      `Unsupported image format (${metadata.format || 'unknown'}). Only JPG, JPEG, PNG, and WebP images are allowed.`
    );
  }

  if (!metadata.width || !metadata.height || metadata.width <= 0 || metadata.height <= 0) {
    throw new Error('Invalid image dimensions. The image file appears to be corrupted.');
  }

  let quality = 85;
  let outputBuffer = await sharp(buffer)
    .resize(TARGET_DIMENSION, TARGET_DIMENSION, {
      fit: 'cover',
      position: 'center',
    })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();

  while (outputBuffer.length > MAX_PROCESSED_SIZE && quality > 15) {
    quality -= 15;
    outputBuffer = await sharp(buffer)
      .resize(TARGET_DIMENSION, TARGET_DIMENSION, {
        fit: 'cover',
        position: 'center',
      })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
  }

  if (outputBuffer.length > MAX_PROCESSED_SIZE) {
    throw new Error(
      `Image could not be compressed below the 100 KB limit (current: ${(outputBuffer.length / 1024).toFixed(1)} KB). Please select a different image.`
    );
  }

  const processedMeta = await sharp(outputBuffer).metadata();
  if (
    processedMeta.width !== TARGET_DIMENSION ||
    processedMeta.height !== TARGET_DIMENSION
  ) {
    throw new Error(
      `Processed image dimension mismatch: expected ${TARGET_DIMENSION}x${TARGET_DIMENSION}, got ${processedMeta.width}x${processedMeta.height}.`
    );
  }

  const fileName = `product-${Date.now()}-${Math.round(Math.random() * 1e6)}.jpg`;
  const filePath = path.join(PRODUCT_UPLOAD_DIR, fileName);
  await fs.promises.writeFile(filePath, outputBuffer);

  return {
    relativePath: `/uploads/products/${fileName}`,
    fileName,
    sizeBytes: outputBuffer.length,
    width: processedMeta.width,
    height: processedMeta.height,
  };
};

/**
 * Safely delete an uploaded product thumbnail from disk.
 */
export const deleteProductImage = (relativePath?: string): void => {
  if (!relativePath || !relativePath.startsWith('/uploads/products/')) {
    return;
  }
  const fileName = path.basename(relativePath);
  const fullPath = path.join(PRODUCT_UPLOAD_DIR, fileName);
  fs.unlink(fullPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.warn(`Failed to delete product image: ${fullPath}`, err.message);
    }
  });
};

/**
 * Validate and save general media image (services, plants, or shop logos)
 * capped at 1200px on the longest side and <= 2 MB.
 */
export const processAndSaveMediaImage = async (
  buffer: Buffer,
  folder: MediaFolder = 'services'
): Promise<ProcessedImageResult> => {
  if (!buffer || buffer.length === 0) {
    throw new Error('No image data received for processing.');
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new Error(
      'Corrupted or invalid image file. The uploaded file is not a readable image.'
    );
  }

  const allowedFormats = ['jpeg', 'png', 'webp'];
  if (!metadata.format || !allowedFormats.includes(metadata.format.toLowerCase())) {
    throw new Error(
      `Unsupported image format (${metadata.format || 'unknown'}). Only JPG, JPEG, PNG, and WebP images are allowed.`
    );
  }

  if (!metadata.width || !metadata.height || metadata.width <= 0 || metadata.height <= 0) {
    throw new Error('Invalid image dimensions. The image file appears to be corrupted.');
  }

  const targetDir = path.join(UPLOADS_ROOT, folder);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const maxDim = 1200;
  const maxBytes = 2 * 1024 * 1024;
  let quality = 84;

  let outputBuffer = await sharp(buffer)
    .resize(maxDim, maxDim, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();

  while (outputBuffer.length > maxBytes && quality > 35) {
    quality -= 15;
    outputBuffer = await sharp(buffer)
      .resize(maxDim, maxDim, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
  }

  if (outputBuffer.length > maxBytes) {
    throw new Error(
      'Processed image exceeds the 2 MB storage limit. Please select a smaller image.'
    );
  }

  const processedMeta = await sharp(outputBuffer).metadata();
  const fileName = `${folder}-${Date.now()}-${Math.round(Math.random() * 1e6)}.jpg`;
  const filePath = path.join(targetDir, fileName);
  await fs.promises.writeFile(filePath, outputBuffer);

  return {
    relativePath: `/uploads/${folder}/${fileName}`,
    fileName,
    sizeBytes: outputBuffer.length,
    width: processedMeta.width || 0,
    height: processedMeta.height || 0,
  };
};

/**
 * Safely delete an uploaded service, plant, or shop image from disk.
 */
export const deleteMediaImage = (
  relativePath: string | undefined,
  folder: MediaFolder = 'services'
): void => {
  const prefix = `/uploads/${folder}/`;
  if (!relativePath || !relativePath.startsWith(prefix)) {
    return;
  }
  const fileName = path.basename(relativePath);
  const fullPath = path.join(UPLOADS_ROOT, folder, fileName);
  fs.unlink(fullPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.warn(`Failed to delete ${folder} image: ${fullPath}`, err.message);
    }
  });
};

/**
 * Validate the PDF magic header (%PDF-) and store it outside the public uploads folder.
 */
export const savePrivateVerificationPdf = async (
  buffer: Buffer
): Promise<SavedPdfResult> => {
  if (!buffer || buffer.length === 0) {
    throw new Error('Verification PDF file is empty.');
  }
  if (buffer.length > MAX_ORIGINAL_UPLOAD_SIZE) {
    throw new Error('Verification PDF exceeds the 5 MB limit.');
  }
  if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error(
      'Corrupted or invalid PDF file. Please upload a valid PDF verification document.'
    );
  }

  if (!fs.existsSync(PRIVATE_VERIFICATION_DIR)) {
    fs.mkdirSync(PRIVATE_VERIFICATION_DIR, { recursive: true });
  }

  const fileName = `verify-${Date.now()}-${Math.round(Math.random() * 1e6)}.pdf`;
  const fullPath = path.join(PRIVATE_VERIFICATION_DIR, fileName);
  await fs.promises.writeFile(fullPath, buffer);

  return {
    fileName,
    privatePath: fileName,
    sizeBytes: buffer.length,
  };
};

export const getPrivateVerificationPdfPath = (fileName?: string): string => {
  if (!fileName) return '';
  return path.join(PRIVATE_VERIFICATION_DIR, path.basename(fileName));
};

export const deletePrivateVerificationPdf = (fileName?: string): void => {
  const fullPath = getPrivateVerificationPdfPath(fileName);
  if (!fullPath) return;
  fs.unlink(fullPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.warn(`Failed to delete verification PDF: ${fullPath}`, err.message);
    }
  });
};

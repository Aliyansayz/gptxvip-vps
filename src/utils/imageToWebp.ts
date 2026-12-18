/**
 * Browser-side image conversion and cropping utilities that prepare WebP blobs
 * before uploading to Cloudflare R2 block storage.
 */

export interface WebpConversionResult {
  blob: Blob;
  filename: string;
  originalFilename: string;
  mimeType: string;
  originalMimeType: string;
  convertedToWebp: boolean;
  byteSize: number;
  originalByteSize: number;
  width: number | null;
  height: number | null;
}

const CONVERTIBLE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/bmp',
  'image/gif',
]);

export function toWebpFilename(originalName: string): string {
  const base = String(originalName || 'image')
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${base || 'image'}.webp`;
}

export async function convertImageFileToWebp(
  file: File,
  options?: { quality?: number; maxDimension?: number }
): Promise<WebpConversionResult> {
  const quality = options?.quality ?? 0.85;
  const maxDimension = options?.maxDimension ?? 1920;
  const originalMimeType = (
    file.type || 'application/octet-stream'
  ).toLowerCase();
  const originalByteSize = file.size;

  if (
    originalMimeType === 'image/webp' ||
    originalMimeType === 'image/svg+xml' ||
    !CONVERTIBLE_MIME_TYPES.has(originalMimeType)
  ) {
    return {
      blob: file,
      filename: file.name,
      originalFilename: file.name,
      mimeType: originalMimeType,
      originalMimeType,
      convertedToWebp: originalMimeType === 'image/webp',
      byteSize: file.size,
      originalByteSize,
      width: null,
      height: null,
    };
  }

  try {
    const bitmap = await createImageBitmap(file);
    let targetW = bitmap.width;
    let targetH = bitmap.height;

    if (targetW > maxDimension || targetH > maxDimension) {
      const scale = Math.min(maxDimension / targetW, maxDimension / targetH);
      targetW = Math.max(1, Math.round(targetW * scale));
      targetH = Math.max(1, Math.round(targetH * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', quality)
    );

    if (!webpBlob || webpBlob.type !== 'image/webp') {
      return {
        blob: file,
        filename: file.name,
        originalFilename: file.name,
        mimeType: originalMimeType,
        originalMimeType,
        convertedToWebp: false,
        byteSize: file.size,
        originalByteSize,
        width: targetW,
        height: targetH,
      };
    }

    return {
      blob: webpBlob,
      filename: toWebpFilename(file.name),
      originalFilename: file.name,
      mimeType: 'image/webp',
      originalMimeType,
      convertedToWebp: true,
      byteSize: webpBlob.size,
      originalByteSize,
      width: targetW,
      height: targetH,
    };
  } catch {
    return {
      blob: file,
      filename: file.name,
      originalFilename: file.name,
      mimeType: originalMimeType,
      originalMimeType,
      convertedToWebp: false,
      byteSize: file.size,
      originalByteSize,
      width: null,
      height: null,
    };
  }
}

export async function cropImageToWebpBlob(
  imageUrl: string,
  options: {
    aspectRatio: number;
    focusX?: number;
    focusY?: number;
    maxWidth?: number;
    quality?: number;
  }
): Promise<{ blob: Blob; width: number; height: number; mimeType: string }> {
  const focusX = Math.max(0, Math.min(1, options.focusX ?? 0.5));
  const focusY = Math.max(0, Math.min(1, options.focusY ?? 0.5));
  const maxWidth = Math.max(120, Math.min(2400, options.maxWidth ?? 1440));
  const quality = options.quality ?? 0.88;
  const aspectRatio = options.aspectRatio > 0 ? options.aspectRatio : 16 / 9;

  const response = await fetch(imageUrl, { credentials: 'same-origin' });
  if (!response.ok) {
    throw new Error(`Could not load source image (${response.status})`);
  }
  const srcBlob = await response.blob();
  const bitmap = await createImageBitmap(srcBlob);

  const srcW = bitmap.width;
  const srcH = bitmap.height;
  const srcRatio = srcW / srcH;

  let cropW = srcW;
  let cropH = srcH;
  if (srcRatio > aspectRatio) {
    cropW = Math.round(srcH * aspectRatio);
  } else if (srcRatio < aspectRatio) {
    cropH = Math.round(srcW / aspectRatio);
  }

  const sx = Math.max(0, Math.min(srcW - cropW, Math.round((srcW - cropW) * focusX)));
  const sy = Math.max(0, Math.min(srcH - cropH, Math.round((srcH - cropH) * focusY)));

  const outW = Math.min(cropW, maxWidth);
  const outH = Math.max(1, Math.round(outW / aspectRatio));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.drawImage(bitmap, sx, sy, cropW, cropH, 0, 0, outW, outH);
  bitmap.close();

  const outBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/webp', quality)
  );
  if (!outBlob) {
    throw new Error('Browser could not encode cropped image');
  }
  return {
    blob: outBlob,
    width: outW,
    height: outH,
    mimeType: outBlob.type || 'image/webp',
  };
}

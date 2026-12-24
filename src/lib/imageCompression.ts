export interface ImageCompressionOptions {
  maxLongEdge?: number;
  quality?: number;
}

export interface CompressedImageResult {
  blob: Blob;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  mimeType: 'image/jpeg';
}

export const DEFAULT_MAX_LONG_EDGE = 1600;
export const DEFAULT_JPEG_QUALITY = 0.8;

export function calculateImageDimensions(
  width: number,
  height: number,
  maxLongEdge = DEFAULT_MAX_LONG_EDGE,
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Image dimensions must be positive numbers.');
  }
  if (!Number.isFinite(maxLongEdge) || maxLongEdge <= 0) {
    throw new Error('Maximum long edge must be a positive number.');
  }
  const longEdge = Math.max(width, height);
  if (longEdge <= maxLongEdge) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxLongEdge / longEdge;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function shouldCompressImage(mimeType: string, fileSize = 0): boolean {
  if (!mimeType || !mimeType.startsWith('image/')) return false;
  // GIFs are often animated; keep them untouched unless sent as a normal file.
  if (mimeType === 'image/gif') return false;
  // Tiny images are not worth recompressing.
  if (fileSize > 0 && fileSize < 12 * 1024) return false;
  return true;
}

export async function compressImageFile(
  file: File,
  options: ImageCompressionOptions = {},
): Promise<CompressedImageResult | null> {
  if (!shouldCompressImage(file.type, file.size)) return null;

  const maxLongEdge = options.maxLongEdge ?? DEFAULT_MAX_LONG_EDGE;
  const quality = options.quality ?? DEFAULT_JPEG_QUALITY;

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('This image could not be opened.'));
      img.src = objectUrl;
    });

    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;
    if (!naturalWidth || !naturalHeight) throw new Error('This image has no usable size.');

    const { width, height } = calculateImageDimensions(naturalWidth, naturalHeight, maxLongEdge);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image editing is not available on this device.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, naturalWidth, naturalHeight, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (!result) reject(new Error('Image compression failed.'));
          else resolve(result);
        },
        'image/jpeg',
        quality,
      );
    });

    // Never replace an image with a larger one.
    if (blob.size >= file.size) return null;

    return {
      blob,
      width,
      height,
      originalSize: file.size,
      compressedSize: blob.size,
      savedBytes: Math.max(0, file.size - blob.size),
      mimeType: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function passesOriginalImage(quality: unknown, rotation: unknown, aspect: unknown): boolean {
  return (
    String(quality ?? '').trim().toLowerCase() === 'original' &&
    Math.abs(Number(rotation) || 0) % 360 === 0 &&
    String(aspect ?? '').trim().toLowerCase() === 'original'
  );
}

export function formatSavedBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

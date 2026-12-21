export interface ProfilePhotoUpload {
  filename: string;
  mimeType: 'image/jpeg';
  base64Data: string;
}

/**
 * Crop the centre square of an image, resize it, and encode it as JPEG so the
 * profile photo is small enough for mobile upload and avatar display.
 */
export async function prepareProfilePhoto(file: File, maxSize = 512, quality = 0.82): Promise<ProfilePhotoUpload> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image file for your profile photo.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Choose an image smaller than 15 MB.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('This image could not be opened.'));
      img.src = objectUrl;
    });
    const side = Math.min(image.naturalWidth || image.width, image.naturalHeight || image.height);
    if (!side) throw new Error('This image has no usable size.');
    const scale = Math.min(1, maxSize / side);
    const outputSide = Math.max(1, Math.round(side * scale));
    const canvas = document.createElement('canvas');
    canvas.width = outputSide;
    canvas.height = outputSide;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image editing is not available on this device.');
    const sx = ((image.naturalWidth || image.width) - side) / 2;
    const sy = ((image.naturalHeight || image.height) - side) / 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outputSide, outputSide);
    ctx.drawImage(image, sx, sy, side, side, 0, 0, outputSide, outputSide);
    return {
      filename: 'profile-photo.jpg',
      mimeType: 'image/jpeg',
      base64Data: canvas.toDataURL('image/jpeg', quality),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to the legacy selection copy below.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

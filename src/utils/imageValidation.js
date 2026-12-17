export const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];

export function validateSelectedPlantImage(asset) {
  if (!asset || !asset.uri) {
    return { valid: false, error: 'Please select or capture a plant image first.' };
  }

  const mime = (asset.type || '').toLowerCase();
  const fileName = (asset.fileName || asset.uri || '').toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some(ext => fileName.endsWith(ext));

  if (mime && !ALLOWED_IMAGE_MIME_TYPES.includes(mime) && !hasAllowedExt) {
    return {
      valid: false,
      error: 'Unsupported image format. Only JPEG and PNG plant images are allowed.',
    };
  }

  if (asset.fileSize && Number(asset.fileSize) > MAX_IMAGE_SIZE_BYTES) {
    const sizeMb = (Number(asset.fileSize) / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `Image is too large (${sizeMb} MB). Maximum supported upload size is 8 MB.`,
    };
  }

  if (asset.width && asset.height && (asset.width < 64 || asset.height < 64)) {
    return {
      valid: false,
      error: 'Image resolution is too low. Capture a clearer photo with at least 64×64 pixels.',
    };
  }

  return { valid: true, error: null };
}

export function normalizeUploadAsset(asset) {
  const mime =
    asset.type && ALLOWED_IMAGE_MIME_TYPES.includes(asset.type.toLowerCase())
      ? asset.type.toLowerCase() === 'image/jpg'
        ? 'image/jpeg'
        : asset.type.toLowerCase()
      : 'image/jpeg';

  const fallbackExt = mime === 'image/png' ? 'png' : 'jpg';
  const name = asset.fileName || `plant_scan_${Date.now()}.${fallbackExt}`;

  return {
    uri: asset.uri,
    type: mime,
    name,
  };
}

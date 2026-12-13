const LEGACY_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=]+$/i;

export const MAX_SITE_IMAGE_FIELD_LENGTH = 500;

export function validateSiteImageUrl(rawUrl: string, existingUrl = ''): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  if (/^data:/i.test(trimmed)) {
    const cleanExisting = existingUrl.trim();
    if (!cleanExisting || trimmed !== cleanExisting) {
      throw new Error(
        'Base64 data URLs are not supported. Please provide a static asset path (e.g. /images/sau-campus.png) or an https:// image URL.',
      );
    }
    if (!LEGACY_DATA_IMAGE_RE.test(trimmed)) {
      throw new Error('Existing data URL must be a valid image encoding.');
    }
    if (trimmed.length > MAX_SITE_IMAGE_FIELD_LENGTH) {
      throw new Error(
        'Existing legacy Base64 image exceeds Firestore’s 500-character limit on this field. Restore the built-in image or paste a static/https:// URL before saving.',
      );
    }
    return trimmed;
  }

  if (trimmed.length > MAX_SITE_IMAGE_FIELD_LENGTH) {
    throw new Error('Image URL must be 500 characters or fewer.');
  }

  if (!trimmed.startsWith('/') && !/^https?:\/\//i.test(trimmed)) {
    throw new Error('Image URL must start with / or https://');
  }

  return trimmed;
}

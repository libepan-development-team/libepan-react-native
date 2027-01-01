/**
 * Shared validation for optional cover images (articles and fan clubs).
 * The same limits are enforced server-side by the Storage buckets
 * (file_size_limit / allowed_mime_types in schema.sql), so a tampered
 * client cannot upload anything bigger or of another type.
 */
export const COVER_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export const COVER_IMAGE_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export type CoverImageValidationError = 'invalid' | 'tooLarge';

export function validateCoverImageAsset(asset: {
  mimeType?: string | null;
  fileSize?: number;
}): CoverImageValidationError | null {
  if (!asset.mimeType || !(asset.mimeType in COVER_IMAGE_MIME_EXTENSIONS)) {
    return 'invalid';
  }
  if (asset.fileSize !== undefined && asset.fileSize > COVER_IMAGE_MAX_BYTES) {
    return 'tooLarge';
  }
  return null;
}

/** True for a freshly picked image that still needs uploading. */
export function isLocalImageUri(uri: string): boolean {
  return /^(blob:|file:|content:|ph:|assets-library:)/i.test(uri);
}

export function isRemoteImageUri(uri: string): boolean {
  return /^https:\/\//i.test(uri);
}

/** Error thrown when a cover upload fails; the UI shows a retry hint. */
export const COVER_UPLOAD_FAILED = 'cover-upload-failed';

export function isCoverUploadError(error: unknown): boolean {
  return error instanceof Error && error.message === COVER_UPLOAD_FAILED;
}

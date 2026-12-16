// Keep these approved folder names aligned with UPLOAD_FOLDERS in waves-media.php.
export const UPLOAD_FOLDERS = [
  "hero",
  "about",
  "who-we-are",
  "experience",
  "service-cards",
  "service-gallery",
  "works",
] as const;

export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

export const MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024;

export const UPLOAD_NAME_PATTERN = /^[0-9a-f-]{36}\.(webp|png|jpg)$/;

export function isUploadFolder(value: unknown): value is UploadFolder {
  return UPLOAD_FOLDERS.some((folder) => folder === value);
}

export function isWorksVideo(fileName: string) {
  return /^works\/[0-9a-f-]{36}\.mp4$/.test(fileName);
}

/** A generated filename, optionally prefixed by one approved folder. */
export function isUploadPath(fileName: string) {
  if (isWorksVideo(fileName)) return true;
  const segments = fileName.split("/");
  return UPLOAD_NAME_PATTERN.test(segments.at(-1) ?? "") &&
    (segments.length === 1 || (segments.length === 2 && isUploadFolder(segments[0])));
}

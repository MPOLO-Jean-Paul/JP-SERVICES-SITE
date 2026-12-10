// Keep the request below the 8 MiB Next Server Actions transport limit,
// including multipart framing, text fields and framework metadata.
export const MIB = 1024 * 1024;
export const ADMIN_UPLOAD_BUDGET = 7 * MIB;
export const UPLOAD_LIMITS = { image: 5 * MIB, logo: 2 * MIB, software: 7 * MIB } as const;
export const IMAGE_SOURCE_LIMIT = 20 * MIB;
export const COMPRESSED_IMAGE_TARGET = 1536 * 1024;
export function uploadKind(name: string) {
  return name === "fichier" ? "software" : name === "logo" ? "logo" : "image";
}
export function fileLimitLabel(name: string) {
  return name === "fichier" ? "7 Mo — utilisez un lien externe pour un fichier plus volumineux." : "JPEG, PNG ou WebP. Les grandes photos sont optimisées automatiquement.";
}

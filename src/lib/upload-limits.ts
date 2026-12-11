// Keep the request below the 8 MiB Next Server Actions transport limit,
// including multipart framing, text fields and framework metadata.
export const MIB = 1024 * 1024;
export const ADMIN_UPLOAD_BUDGET = 7 * MIB;
export const UPLOAD_LIMITS = { image: 5 * MIB, logo: 2 * MIB, software: 50 * MIB } as const;
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif";
export const IMAGE_SOURCE_LIMIT = 20 * MIB;
export const COMPRESSED_IMAGE_TARGET = 1536 * 1024;
export function uploadKind(name: string) {
  return name === "fichier" ? "software" : name === "logo" ? "logo" : "image";
}
export function fileLimitLabel(name: string) {
  if (name === "fichier") return "7 Mio par formulaire. Utilisez un lien externe pour un fichier plus volumineux.";
  const max = UPLOAD_LIMITS[uploadKind(name)] / MIB;
  return `JPEG, PNG, WebP, AVIF ou GIF. Jusqu’à 20 Mio à la sélection et ${max} Mio après optimisation. Les GIF gardent leur taille d’origine.`;
}

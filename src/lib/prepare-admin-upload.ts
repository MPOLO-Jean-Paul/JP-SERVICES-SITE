import { ADMIN_UPLOAD_BUDGET, COMPRESSED_IMAGE_TARGET, IMAGE_SOURCE_LIMIT, UPLOAD_LIMITS, uploadKind } from "@/lib/upload-limits";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);
const SOFTWARE_EXT = /\.(zip|apk|exe|msi|dmg|pkg|deb|rar|7z|pdf)$/i;

async function optimizeImage(file: File, limit: number): Promise<File> {
  if (file.type === "image/gif" && file.size > limit) {
    throw new Error("L’image GIF est trop volumineuse. Choisissez une image plus légère.");
  }
  let bitmap: ImageBitmap | undefined;
  if (typeof createImageBitmap === "function") {
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      throw new Error("L’image est illisible. Sélectionnez un fichier image valide.");
    }
  }
  try {
    // Keep smaller images and GIFs intact. Browsers without a decoder can still send a bounded original.
    if (file.size <= limit && (file.size <= COMPRESSED_IMAGE_TARGET || file.type === "image/gif" || !bitmap)) return file;
    if (!bitmap) throw new Error("Décodage indisponible");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas indisponible");
    for (const max of [2000, 1600, 1200, 900]) {
      const ratio = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.86, 0.76, 0.66]) {
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
        if (blob?.type === "image/webp" && blob.size <= Math.min(COMPRESSED_IMAGE_TARGET, limit)) {
          return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: blob.type, lastModified: file.lastModified });
        }
      }
    }
  } catch {
    // A supported original can still be sent if within the server-side limit.
  } finally {
    bitmap?.close();
  }
  if (file.size <= limit) return file;
  throw new Error("Impossible d’optimiser cette image. Choisissez une photo JPEG, PNG ou WebP plus légère.");
}

export async function prepareAdminUpload(fd: FormData): Promise<FormData> {
  const result = new FormData();
  let size = 0;
  for (const [name, value] of fd.entries()) {
    if (typeof value === "string") {
      size += new TextEncoder().encode(value).length + 512;
      result.append(name, value);
      continue;
    }
    if (!value.size) { result.append(name, value); continue; }
    const kind = uploadKind(name);
    const limit = UPLOAD_LIMITS[kind];
    let file = value;
    if (kind === "software") {
      if (!SOFTWARE_EXT.test(file.name)) throw new Error("Format du fichier non autorisé.");
      if (file.size > ADMIN_UPLOAD_BUDGET) throw new Error("Le fichier dépasse 7 Mio. Renseignez plutôt un lien de téléchargement externe.");
    } else {
      if (!IMAGE_TYPES.has(file.type)) throw new Error("Format d’image non pris en charge. Choisissez JPEG, PNG, WebP, GIF ou AVIF.");
      if (file.size > IMAGE_SOURCE_LIMIT) throw new Error("Cette image dépasse 20 Mo. Choisissez une photo plus légère.");
      file = await optimizeImage(file, limit);
    }
    size += file.size + 1024;
    if (size > ADMIN_UPLOAD_BUDGET) throw new Error("Le formulaire dépasse 7 Mo au total. Réduisez les fichiers ou utilisez un lien externe.");
    result.append(name, file);
  }
  if (size > ADMIN_UPLOAD_BUDGET) throw new Error("Le formulaire dépasse la taille autorisée.");
  return result;
}

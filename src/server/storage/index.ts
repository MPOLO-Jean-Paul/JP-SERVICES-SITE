import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { env } from "@/env";
import { isR2Endpoint } from "@/lib/r2-storage";
import { UPLOAD_LIMITS } from "@/lib/upload-limits";

export type UploadKind = "image" | "software" | "logo";

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
const SOFTWARE_EXT = new Set(["zip", "apk", "exe", "msi", "dmg", "pkg", "deb", "rar", "7z", "pdf"]);

/** Dossier des fichiers téléversés en mode local (hors de public/, servi par la route /uploads). */
export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
const localPath = (key: string) => path.join(UPLOAD_DIR, key.replace(/^uploads\//, ""));
const CAMPAIGN_PREFIX = "private/campaigns/";
export const LEGACY_CAMPAIGN_PREFIX = "uploads/campagnes/";

function campaignBucket() {
  const bucket = env.CAMPAIGN_PRIVATE_BUCKET;
  if (!bucket || bucket === env.S3_BUCKET) throw new UploadError("Configurez un compartiment privé distinct pour les campagnes.");
  return bucket;
}

function privateCampaignKey(key: string) {
  return /^private\/campaigns\/[a-f0-9]{24}\.(?:jpg|png|webp|gif|avif)$/.test(key);
}

export { UPLOAD_LIMITS } from "@/lib/upload-limits";

function sniffImageType(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buf.subarray(0, 6).toString("ascii") === "GIF87a" || buf.subarray(0, 6).toString("ascii") === "GIF89a") return "image/gif";
  if (buf.subarray(4, 12).toString("ascii").includes("ftypavif")) return "image/avif";
  return null;
}

export class UploadError extends Error {}

/**
 * Valide un fichier téléversé (type réel, taille, extension) et le stocke via le pilote configuré.
 * Retourne le chemin relatif persisté en base (ex. « uploads/formations/abcd.webp »).
 */
export async function storeUpload(file: File, kind: UploadKind, folder: string): Promise<string> {
  const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, "").replace(/^\/+|\/+$/g, "");
  return storeFile(file, kind, `uploads/${safeFolder}/`);
}

export const storeCampaignImage = (file: File) => storeFile(file, "image", CAMPAIGN_PREFIX);

async function storeFile(file: File, kind: UploadKind, prefix: string): Promise<string> {
  const limit = UPLOAD_LIMITS[kind];
  if (file.size <= 0) throw new UploadError("Fichier vide.");
  if (file.size > limit) throw new UploadError(`Le fichier dépasse la taille autorisée (${Math.round(limit / 1024 / 1024)} Mo).`);
  const buffer = Buffer.from(await file.arrayBuffer());
  let ext: string;
  let contentType: string;
  if (kind === "image" || kind === "logo") {
    const type = sniffImageType(buffer);
    if (!type || !IMAGE_TYPES[type]) throw new UploadError("Format d'image non reconnu (JPEG, PNG, WebP, GIF, AVIF).");
    ext = IMAGE_TYPES[type]!;
    contentType = type;
  } else {
    ext = (file.name.split(".").pop() ?? "").toLowerCase();
    if (!SOFTWARE_EXT.has(ext)) throw new UploadError("Format de fichier non autorisé (zip, apk, exe, msi, dmg, pkg, deb, rar, 7z, pdf).");
    contentType = "application/octet-stream";
  }
  const key = `${prefix}${randomBytes(12).toString("hex")}.${ext}`;
  const privateImage = prefix === CAMPAIGN_PREFIX;
  if (env.STORAGE_DRIVER === "s3") {
    await s3Put(key, buffer, contentType, privateImage ? campaignBucket() : env.S3_BUCKET, privateImage);
  } else {
    const dest = localPath(key);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, buffer, { mode: privateImage ? 0o600 : 0o644 });
  }
  return key;
}

export async function deleteUpload(key: string | null | undefined): Promise<void> {
  const normalized = (key ?? "").replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized.startsWith("uploads/") || normalized.includes("..")) return;
  try {
    if (env.STORAGE_DRIVER === "s3") await s3Delete(normalized);
    else await unlink(localPath(normalized));
  } catch {
    /* fichier déjà absent */
  }
}

/** URL publique d'un chemin stocké : toujours servi par la route /uploads (disque local ou S3/R2). */
export function publicUrl(key: string): string {
  if (/^https?:\/\//i.test(key)) return key;
  return "/" + key.replace(/^\/+/, "");
}

const MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif", svg: "image/svg+xml", mp4: "video/mp4", webm: "video/webm", pdf: "application/pdf" };
export const contentTypeFor = (key: string) => MIME[(key.split(".").pop() ?? "").toLowerCase()] ?? "application/octet-stream";

export function canonicalUploadKey(key: string): string | null {
  const normalized = key.replace(/\\/g, "/").replace(/^\/+/, "");
  const segments = normalized.split("/");
  if (segments[0] !== "uploads" || segments.length < 3 ||
      segments.some((segment) => !segment || segment === "." || segment === ".." || /[\u0000-\u001f\u007f]/.test(segment))) return null;
  return normalized;
}

/** Lecture d’un fichier stocké (local ou S3/R2). `prefix` restreint les dossiers accessibles. */
export async function readUpload(key: string, prefix = "uploads/"): Promise<{ body: ReadableStream; size: number } | null> {
  const normalized = canonicalUploadKey(key);
  if (!normalized?.startsWith(prefix)) return null;
  if (env.STORAGE_DRIVER === "s3") return s3Get(normalized, env.S3_BUCKET).catch(() => null);
  return readLocalFile(normalized);
}

export function readCampaignImage(key: string) {
  if (privateCampaignKey(key)) {
    if (env.STORAGE_DRIVER === "s3") return s3Get(key, campaignBucket()).catch(() => null);
    return readLocalFile(key);
  }
  // Les anciennes clés locales ou R2 sont lues par le serveur pendant la migration.
  return readUpload(key, LEGACY_CAMPAIGN_PREFIX);
}

export async function deleteCampaignImage(key?: string) {
  if (!key || !privateCampaignKey(key)) return;
  try {
    if (env.STORAGE_DRIVER === "s3") await s3Delete(key, campaignBucket());
    else await unlink(localPath(key));
  } catch {
    // Une suppression différée peut nettoyer les objets privés orphelins.
  }
}

async function readLocalFile(key: string): Promise<{ body: ReadableStream; size: number } | null> {
  try {
    const full = localPath(key);
    const info = await stat(full);
    if (!info.isFile()) return null;
    const { createReadStream } = await import("node:fs");
    const { Readable } = await import("node:stream");
    return { body: Readable.toWeb(createReadStream(full)) as ReadableStream, size: info.size };
  } catch {
    return null;
  }
}

/** Flux de lecture pour les téléchargements contrôlés (logiciels). */
export const readUploadStream = (key: string) => readUpload(key, "uploads/logiciels/");

/* ───────── S3 / Cloudflare R2 ───────── */
async function s3Client() {
  const { S3Client } = await import("@aws-sdk/client-s3");
  if (!env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) throw new UploadError("Stockage S3 incomplet : vérifiez S3_BUCKET et les clés d'accès.");
  const r2 = isR2Endpoint(env.S3_ENDPOINT);
  return new S3Client({
    region: r2 ? "auto" : env.S3_REGION,
    // R2 does not support all AWS SDK automatic full-object checksum modes.
    ...(r2 ? { requestChecksumCalculation: "WHEN_REQUIRED" as const, responseChecksumValidation: "WHEN_REQUIRED" as const } : {}),
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: Boolean(env.S3_ENDPOINT),
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
  });
}
async function s3Put(key: string, body: Buffer, contentType: string, bucket: string | undefined, privateImage: boolean) {
  if (!bucket) throw new UploadError("Compartiment S3 manquant.");
  const { PutObjectCommand } = await import("@aws-sdk/client-s3");
  await (await s3Client()).send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentLength: body.byteLength, ...(isR2Endpoint(env.S3_ENDPOINT) ? { ContentMD5: createHash("md5").update(body).digest("base64") } : {}), ContentType: contentType, CacheControl: privateImage ? "private, no-store" : "public, max-age=31536000, immutable" }));
}
async function s3Delete(key: string, bucket = env.S3_BUCKET) {
  const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
  await (await s3Client()).send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}
async function s3Get(key: string, bucket: string | undefined) {
  const { GetObjectCommand } = await import("@aws-sdk/client-s3");
  const res = await (await s3Client()).send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!res.Body) return null;
  return { body: res.Body.transformToWebStream() as ReadableStream, size: Number(res.ContentLength ?? 0) };
}

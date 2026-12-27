/**
 * Environment-only production preflight.
 * It never opens a network connection or prints values of credentials.
 * Use before migrations and before accepting real registrations.
 */
const required = [
  "DATABASE_URL",
  "APP_SECRET",
  "SMTP_FROM_ADDRESS",
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

const missing = required.filter((key) => !process.env[key]?.trim());
const invalid: string[] = [];
const hasMailApi = Boolean(process.env.RESEND_API_KEY?.trim());
const hasSmtp = Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_USERNAME?.trim() && process.env.SMTP_PASSWORD?.trim());
if (!hasMailApi && !hasSmtp) invalid.push("messagerie (RESEND_API_KEY ou paramètres SMTP complets requis)");

if (process.env.APP_SECRET && process.env.APP_SECRET.length < 32) {
  invalid.push("APP_SECRET (moins de 32 caractères)");
}
if (process.env.STORAGE_DRIVER !== "s3") invalid.push("STORAGE_DRIVER (doit être s3)");
if (process.env.JP_PREVIEW_MODE === "1") invalid.push("JP_PREVIEW_MODE (désactiver pour la production)");

const appUrl = process.env.APP_URL;
try {
  const parsed = new URL(appUrl ?? "");
  if (parsed.protocol !== "https:" || parsed.hostname !== "jp-services.org") {
    invalid.push("APP_URL (https://jp-services.org attendu)");
  }
} catch {
  invalid.push("APP_URL (adresse HTTPS invalide)");
}

const storageUrl = process.env.S3_ENDPOINT;
if (storageUrl && !storageUrl.startsWith("https://")) invalid.push("S3_ENDPOINT (HTTPS requis)");
const fromAddress = process.env.SMTP_FROM_ADDRESS;
if (fromAddress && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fromAddress)) invalid.push("SMTP_FROM_ADDRESS (adresse invalide)");

if (process.env.JP_HOST_ISOLATION === "1") {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(process.env.JP_EDGE_ORIGIN_SECRET ?? "")) invalid.push("JP_EDGE_ORIGIN_SECRET (jeton aléatoire base64url requis)");
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(process.env.JP_PROXY_ORIGIN_SECRET ?? "") || process.env.JP_PROXY_ORIGIN_SECRET === process.env.JP_EDGE_ORIGIN_SECRET) invalid.push("JP_PROXY_ORIGIN_SECRET (jeton indépendant base64url requis)");
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(process.env.JP_ACCESS_TEAM_ORIGIN ?? "")) invalid.push("JP_ACCESS_TEAM_ORIGIN (origine Access exacte requise)");
  if (!/^[a-f0-9]{64}$/.test(process.env.JP_ACCESS_ADMIN_AUD ?? "")) invalid.push("JP_ACCESS_ADMIN_AUD (audience de l'application admin requise)");
} else if (process.env.JP_HOST_ISOLATION !== undefined && process.env.JP_HOST_ISOLATION !== "0") {
  invalid.push("JP_HOST_ISOLATION (0 ou 1 uniquement)");
}

if (missing.length || invalid.length) {
  console.error(
    "JP-Services : prérequis de production non satisfaits. " +
    [...missing.map((name) => `Manquant : ${name}`), ...invalid.map((s) => `Invalide : ${s}`)].join(" ; "),
  );
  process.exitCode = 1;
} else {
  console.info("✔ Configuration de production : variables indispensables présentes et cohérentes.");
}

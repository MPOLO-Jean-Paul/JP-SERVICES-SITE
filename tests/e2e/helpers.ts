import { createCipheriv, createHmac, randomBytes } from "node:crypto";
import postgres from "postgres";
import type { Page } from "@playwright/test";
import { Secret } from "otpauth";
import { memberCodeFingerprint } from "../../src/lib/member-code";

export const isolatedDatabases = [
  "postgres://jp:jp_dev_password@127.0.0.1:5432/jpservices",
  "postgres://jp:jp_ci_password@127.0.0.1:5432/jpservices",
  "postgres://jp:jp_ci_password@127.0.0.1:55432/jpservices",
  "postgres://jp:jp_audit_local@127.0.0.1:5542/jp_audit",
];

export function testDatabase() {
  const url = process.env.DATABASE_URL ?? "";
  if (!isolatedDatabases.includes(url)) throw new Error("PostgreSQL local de test requis.");
  return postgres(url, { max: 1, onnotice: () => {} });
}

export const ADMIN = { email: process.env.E2E_ADMIN_EMAIL ?? "admin@jp-services.test", password: process.env.E2E_ADMIN_PASSWORD ?? "Admin-Demo-2026" };

/** Remplace le code d’activation d’une inscription en attente par un code connu (les e-mails ne sont pas lus en test). */
export async function forceActivationCode(email: string, code = "123456") {
  const sql = testDatabase();
  try {
    const token = memberCodeFingerprint(process.env.MEMBER_CODE_KEY!, "activation", email, code);
    await sql`UPDATE temp_users SET token = ${token}, date_demande = NOW() WHERE email = ${email}`;
    return code;
  } finally {
    await sql.end();
  }
}

/** Injecte un code connu dans la base éphémère sans envoyer de message. */
export async function forceResetCode(email: string, code = "654321") {
  const sql = testDatabase();
  try {
    const [account] = await sql`SELECT id FROM users WHERE email = ${email}`;
    if (!account) throw new Error("Compte fictif introuvable.");
    const token = memberCodeFingerprint(process.env.MEMBER_CODE_KEY!, "reset", Number(account.id), code);
    await sql`UPDATE users SET reset_token = ${token}, reset_expire = NOW() + INTERVAL '20 minutes' WHERE email = ${email}`;
    return code;
  } finally {
    await sql.end();
  }
}

/** Une console fictive déjà enrôlée pour les suites qui vérifient les autres fonctions admin. */
export async function loginTestAdmin(page: Page) {
  const sql = testDatabase();
  const code = randomBytes(10).toString("hex");
  try {
    const [user] = await sql`SELECT id FROM users WHERE role = 'admin' AND email = ${ADMIN.email}`;
    if (!user) throw new Error("Administrateur fictif introuvable.");
    const key = Buffer.from(process.env.ADMIN_MFA_KEY!, "hex");
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(`user:${user.id}`));
    const encrypted = Buffer.concat([cipher.update(new Secret({ size: 20 }).base32, "utf8"), cipher.final()]);
    const secret = Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
    const backupKey = createHmac("sha256", key).update("jp-admin-recovery-key-v1").digest();
    const fingerprint = createHmac("sha256", backupKey).update(JSON.stringify([Number(user.id), code])).digest("hex");
    await sql`UPDATE users SET admin_totp_secret = COALESCE(admin_totp_secret, ${secret}) WHERE id = ${user.id}`;
    await sql`INSERT INTO admin_recovery_codes (user_id, fingerprint) VALUES (${user.id}, ${fingerprint})`;
  } finally {
    await sql.end();
  }
  await login(page, ADMIN.email, ADMIN.password, "/admin/connexion");
  await page.getByLabel("Code d’authentification ou de secours").fill(code);
  await page.getByRole("button", { name: "Vérifier et continuer" }).click();
  await page.waitForURL(/\/admin$/);
}

export async function acceptCookies(page: Page) {
  await page.addInitScript(() => localStorage.setItem("jp_consent", JSON.stringify({ analytics: false, at: Date.now() })));
}

export async function login(page: Page, email: string, password: string, path = "/connexion") {
  await page.goto(path);
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.locator("#mot_de_passe").fill(password);
  await page.getByRole("button", { name: /se connecter/i }).click();
}

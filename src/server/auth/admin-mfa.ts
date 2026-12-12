import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { Secret, TOTP } from "otpauth";
import { env } from "@/env";
import { db, schema } from "@/server/db";
import { clientIp, insertVerifiedAdminSession, setSessionCookie, type SessionTransaction } from "./session";
import { rateLimit } from "@/server/security/rate-limit";

const COOKIE = "jp_admin_verification";
const PATH = "/connexion/verification";
const TTL_SECONDS = 300;
const users = schema.users;
const challenges = schema.adminMfaChallenges;
const recoveryCodes = schema.adminRecoveryCodes;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

type Enrollment = { secret: string; backupCodes: string[]; grantFingerprint: string };

function key() {
  if (!env.ADMIN_MFA_KEY) throw new Error("Clé de vérification administrateur manquante.");
  return Buffer.from(env.ADMIN_MFA_KEY, "hex");
}

function seal(value: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function open(value: string, context: string) {
  const data = Buffer.from(value, "base64url");
  const cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString("utf8");
}

function enrollmentGrant(email: string) {
  const account = process.env.JP_ADMIN_MFA_ENROLL_EMAIL?.trim().toLowerCase();
  const fingerprint = process.env.JP_ADMIN_MFA_ENROLL_CODE_HASH ?? "";
  const expiresAt = Date.parse(process.env.JP_ADMIN_MFA_ENROLL_EXPIRES_AT ?? "");
  const now = Date.now();
  if (email !== account || !/^[a-f0-9]{64}$/.test(fingerprint)
    || !Number.isFinite(expiresAt) || expiresAt <= now || expiresAt - now > 24 * 60 * 60 * 1000) return null;
  return fingerprint;
}

function backupFingerprint(userId: number, code: string) {
  const backupKey = createHmac("sha256", key()).update("jp-admin-recovery-key-v1").digest();
  return createHmac("sha256", backupKey).update(JSON.stringify([userId, code])).digest("hex");
}

function totpFor(secret: string) {
  return new TOTP({ issuer: "JP Services", secret, digits: 6, period: 30, algorithm: "SHA1" });
}

export async function beginAdminMfa(userId: number, passwordHash: string) {
  if (!env.ADMIN_MFA_KEY) return false;
  const token = randomBytes(32).toString("base64url");
  const stored = await db.transaction(async (tx) => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user || user.role !== "admin" || user.isActive !== 1 || user.motDePasse !== passwordHash) return false;
    const data = { id: digest(token), userId, passwordFingerprint: digest(passwordHash),
      expiresAt: new Date(Date.now() + TTL_SECONDS * 1000), enrollment: null };
    await tx.insert(challenges).values(data).onConflictDoUpdate({ target: challenges.userId, set: data });
    return true;
  });
  if (!stored) return false;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: env.NODE_ENV === "production", sameSite: "strict", path: PATH, maxAge: TTL_SECONDS,
  });
  return true;
}

async function challengeId() {
  const token = (await cookies()).get(COOKIE)?.value ?? "";
  return env.ADMIN_MFA_KEY && /^[A-Za-z0-9_-]{43}$/.test(token) ? digest(token) : null;
}

function matches(challenge: typeof challenges.$inferSelect | undefined, user: typeof users.$inferSelect | undefined) {
  return !!challenge && !!user && challenge.expiresAt.getTime() > Date.now()
    && user.isActive === 1 && user.role === "admin" && challenge.passwordFingerprint === digest(user.motDePasse);
}

export async function adminMfaScreen() {
  const id = await challengeId();
  if (!id) return null;
  const [row] = await db.select({ challenge: challenges, user: users }).from(challenges)
    .innerJoin(users, eq(users.id, challenges.userId)).where(eq(challenges.id, id));
  if (!row || !matches(row.challenge, row.user)) return null;
  if (row.user.adminTotpSecret) return { mode: "verify" } as const;
  if (!row.challenge.enrollment) return { mode: "authorize" } as const;
  const enrollment = JSON.parse(open(row.challenge.enrollment, `pending:${id}`)) as Enrollment;
  return { mode: "enroll", secret: enrollment.secret, backupCodes: enrollment.backupCodes } as const;
}

async function withChallenge<T>(fn: (
  tx: SessionTransaction,
  challenge: typeof challenges.$inferSelect,
  user: typeof users.$inferSelect,
) => Promise<T>) {
  const id = await challengeId();
  if (!id) return null;
  const [hint] = await db.select({ userId: challenges.userId }).from(challenges).where(eq(challenges.id, id));
  if (!hint) return null;
  const ip = await clientIp();
  if (!await rateLimit(`admin-mfa:ip:${ip}`, 30, 300) || !await rateLimit(`admin-mfa:user:${hint.userId}`, 8, 300)) {
    return "limited" as const;
  }
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(users).where(eq(users.id, hint.userId)).for("update");
    const [challenge] = await tx.select().from(challenges).where(eq(challenges.id, id));
    if (!challenge || !user || !matches(challenge, user)) return null;
    return fn(tx, challenge, user);
  });
}

export async function authorizeEnrollment(code: string) {
  return withChallenge(async (tx, challenge, user) => {
    if (user.adminTotpSecret || challenge.enrollment || !/^[a-f0-9]{48}$/.test(code)) return false;
    const fingerprint = enrollmentGrant(user.email);
    if (!fingerprint || !timingSafeEqual(Buffer.from(fingerprint, "hex"), Buffer.from(digest(code), "hex"))) return false;
    const [used] = await tx.select().from(schema.adminAccessCodes).where(eq(schema.adminAccessCodes.fingerprint, fingerprint));
    if (used) return false;
    const enrollment: Enrollment = {
      secret: new Secret({ size: 20 }).base32,
      backupCodes: Array.from({ length: 8 }, () => randomBytes(10).toString("hex")),
      grantFingerprint: fingerprint,
    };
    await tx.update(challenges).set({ enrollment: seal(JSON.stringify(enrollment), `pending:${challenge.id}`) })
      .where(eq(challenges.id, challenge.id));
    return true;
  });
}

export async function finishAdminMfa(code: string) {
  const session = await withChallenge(async (tx, challenge, user) => {
    let encryptedSecret = user.adminTotpSecret;
    const context = `user:${user.id}`;
    if (!encryptedSecret) {
      if (!challenge.enrollment || !/^\d{6}$/.test(code)) return null;
      const enrollment = JSON.parse(open(challenge.enrollment, `pending:${challenge.id}`)) as Enrollment;
      if (enrollmentGrant(user.email) !== enrollment.grantFingerprint) return null;
      const totp = totpFor(enrollment.secret);
      const timestamp = Date.now();
      const delta = totp.validate({ token: code, timestamp, window: 1 });
      if (delta === null) return null;
      const [grant] = await tx.insert(schema.adminAccessCodes).values({ fingerprint: enrollment.grantFingerprint })
        .onConflictDoNothing().returning();
      if (!grant) return null;
      encryptedSecret = seal(enrollment.secret, context);
      await tx.update(users).set({ adminTotpSecret: encryptedSecret, adminTotpCounter: totp.counter({ timestamp }) + delta })
        .where(eq(users.id, user.id));
      await tx.insert(recoveryCodes).values(enrollment.backupCodes.map((backup) => ({
        userId: user.id, fingerprint: backupFingerprint(user.id, backup),
      })));
    } else if (/^\d{6}$/.test(code)) {
      const totp = totpFor(open(encryptedSecret, context));
      const timestamp = Date.now();
      const delta = totp.validate({ token: code, timestamp, window: 1 });
      if (delta === null) return null;
      const counter = totp.counter({ timestamp }) + delta;
      if (user.adminTotpCounter !== null && counter <= user.adminTotpCounter) return null;
      await tx.update(users).set({ adminTotpCounter: counter }).where(eq(users.id, user.id));
    } else if (/^[a-f0-9]{20}$/.test(code)) {
      const [backup] = await tx.delete(recoveryCodes).where(and(
        eq(recoveryCodes.userId, user.id), eq(recoveryCodes.fingerprint, backupFingerprint(user.id, code)),
      )).returning();
      if (!backup) return null;
    } else {
      return null;
    }
    await tx.delete(challenges).where(eq(challenges.id, challenge.id));
    return insertVerifiedAdminSession(tx, user.id, user.motDePasse, encryptedSecret);
  });
  if (session === "limited") return "limited";
  if (!session) return false;
  await setSessionCookie(session);
  (await cookies()).set(COOKIE, "", { path: PATH, maxAge: 0 });
  return true;
}

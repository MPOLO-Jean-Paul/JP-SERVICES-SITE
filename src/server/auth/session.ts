import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { env } from "@/env";

export const SESSION_COOKIE = "jp_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 jours glissants
const ADMIN_TTL_MS = 8 * 60 * 60 * 1000;
const ROTATE_AFTER_MS = 1000 * 60 * 60 * 24; // prolonge la session au plus une fois par jour

export type SessionUser = {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  photoProfil: string;
  authProvider: string;
  displayName: string;
  isAdmin: boolean;
};

function hashToken(token: string) {
  return createHash("sha256").update(token + env.APP_SECRET).digest("hex");
}

function adminCredential(passwordHash: string, totpSecret: string) {
  return createHmac("sha256", env.APP_SECRET).update(JSON.stringify(["admin-mfa-v1", passwordHash, totpSecret])).digest("hex");
}

export type SessionTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function requestMeta() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  const ip = (forwarded ? forwarded.split(",")[0] : h.get("x-real-ip")) ?? "";
  return { ip: ip.trim().slice(0, 45), userAgent: (h.get("user-agent") ?? "").slice(0, 255) };
}

/** La ligne utilisateur est verrouillée pendant l’émission d’une session. */
export async function createSession(
  userId: number,
  options: { persistent?: boolean; passwordHash: string } | { googleId: string },
) {
  const user = schema.users;
  const remember = "persistent" in options ? options.persistent ?? true : true;
  const session = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(user).where(eq(user.id, userId)).for("update");
    if (!row || row.isActive !== 1 || row.role === "admin") return null;
    if ("passwordHash" in options ? options.passwordHash !== row.motDePasse : options.googleId !== row.googleId) return null;
    return insertSession(tx, userId, remember, null);
  });
  if (!session) return false;
  await setSessionCookie(session);
  return true;
}

export async function insertVerifiedAdminSession(
  tx: SessionTransaction,
  userId: number,
  passwordHash: string,
  totpSecret: string,
) {
  return insertSession(tx, userId, false, adminCredential(passwordHash, totpSecret));
}

async function insertSession(tx: SessionTransaction, userId: number, remember: boolean, credential: string | null) {
  const token = randomBytes(32).toString("base64url");
  const meta = await requestMeta();
  const ttl = credential ? ADMIN_TTL_MS : remember ? SESSION_TTL_MS : 12 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttl);
  await tx.insert(schema.sessions).values({
    id: hashToken(token), userId, userAgent: meta.userAgent, ipAddress: meta.ip, expiresAt, adminCredential: credential,
  });
  return { token, expiresAt, remember };
}

export async function setSessionCookie({ token, expiresAt, remember }: Awaited<ReturnType<typeof insertSession>>) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    ...(remember ? { expires: expiresAt } : {}),
  });
  if (Math.random() < 0.05) await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date())).catch(() => {});
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token))).catch(() => {});
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: number) {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

/** Utilisateur courant (mis en cache pour la durée de la requête). */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const id = hashToken(token);
  const rows = await db
    .select({
      adminCredential: schema.sessions.adminCredential,
      adminPasswordHash: sql<string | null>`CASE WHEN ${schema.users.role} = 'admin' THEN ${schema.users.motDePasse} END`,
      adminTotpSecret: schema.users.adminTotpSecret,
      createdAt: schema.sessions.createdAt,
      lastSeenAt: schema.sessions.lastSeenAt,
      user: {
        id: schema.users.id,
        nom: schema.users.nom,
        prenom: schema.users.prenom,
        email: schema.users.email,
        role: schema.users.role,
        photoProfil: schema.users.photoProfil,
        authProvider: schema.users.authProvider,
        isActive: schema.users.isActive,
      },
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, id), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row || row.user.isActive !== 1) return null;
  const isAdmin = row.user.role === "admin";
  if (isAdmin) {
    const credential = row.adminCredential;
    if (!row.adminPasswordHash || !row.adminTotpSecret || !env.ADMIN_MFA_KEY || !credential || !/^[a-f0-9]{64}$/.test(credential)
      || Date.now() - row.createdAt.getTime() >= ADMIN_TTL_MS
      || !timingSafeEqual(Buffer.from(credential), Buffer.from(adminCredential(row.adminPasswordHash, row.adminTotpSecret)))) return null;
  } else if (row.adminCredential) {
    return null;
  }
  if (!isAdmin && Date.now() - row.lastSeenAt.getTime() > ROTATE_AFTER_MS) {
    await db
      .update(schema.sessions)
      .set({ lastSeenAt: new Date(), expiresAt: new Date(Date.now() + SESSION_TTL_MS) })
      .where(eq(schema.sessions.id, id))
      .catch(() => {});
  }
  const u = row.user;
  const displayName = `${u.prenom} ${u.nom}`.trim() || u.email.split("@")[0] || "Membre";
  return { ...u, displayName, isAdmin };
});

export async function requireUser(returnTo?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    const target = returnTo ? `/connexion?redirect_to=${encodeURIComponent(returnTo)}` : "/connexion";
    redirect(target);
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  if (!user.isAdmin) redirect("/?acces=refuse");
  return user;
}

export async function clientIp(): Promise<string> {
  return (await requestMeta()).ip || "unknown";
}

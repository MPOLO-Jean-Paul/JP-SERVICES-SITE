import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { env } from "@/env";
import { ADMIN_ORIGIN, hasOriginProof, isolationEnabled, surfaceOf, trustedVisitorIp } from "@/server/security/host-policy";
import { adminAccessSubject } from "@/server/security/access-token";

export const SESSION_COOKIE = "jp_session";
const ADMIN_COOKIE = "__Host-jp_admin_session";

/** A verified Access identity is part of the admin session namespace. */
async function sessionContext(): Promise<{ cookie: string; subject: string | null; adminOnly: boolean } | null> {
  if (!isolationEnabled()) return { cookie: SESSION_COOKIE, subject: null, adminOnly: false };
  const h = await headers();
  if (!hasOriginProof(h)) return null;
  if (surfaceOf(h) === "public") return { cookie: SESSION_COOKIE, subject: null, adminOnly: false };
  if (surfaceOf(h) !== "admin") return null;
  const subject = await adminAccessSubject(h);
  return subject ? { cookie: ADMIN_COOKIE, subject, adminOnly: true } : null;
}

export async function adminRequestAllowed(requireOrigin = false): Promise<boolean> {
  if (!isolationEnabled()) return true;
  const h = await headers();
  return (!requireOrigin || h.get("origin") === ADMIN_ORIGIN) && !!await adminAccessSubject(h);
}

export async function publicRequestAllowed(): Promise<boolean> {
  if (!isolationEnabled()) return true;
  const h = await headers();
  return surfaceOf(h) === "public" && hasOriginProof(h);
}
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

function hashToken(token: string, subject: string | null = null) {
  const value = subject ? `admin:${subject}:${token}` : token;
  return createHash("sha256").update(value + env.APP_SECRET).digest("hex");
}

function adminCredential(passwordHash: string) {
  return createHash("sha256").update(passwordHash).digest("hex");
}

async function requestMeta() {
  const h = await headers();
  if (isolationEnabled()) return { ip: trustedVisitorIp(h), userAgent: (h.get("user-agent") ?? "").slice(0, 255) };
  const forwarded = h.get("x-forwarded-for");
  const ip = (forwarded ? forwarded.split(",")[0] : h.get("x-real-ip")) ?? "";
  return { ip: ip.trim().slice(0, 45), userAgent: (h.get("user-agent") ?? "").slice(0, 255) };
}

/**
 * Crée une session serveur et dépose le cookie HttpOnly.
 * `persistent: false` (« Rester connecté » décoché) : cookie de session effacé à la fermeture
 * du navigateur, et session serveur limitée à 12 heures.
 */
export async function createSession(
  userId: number,
  { persistent = true, adminPasswordHash }: { persistent?: boolean; adminPasswordHash?: string } = {},
) {
  const context = await sessionContext();
  if (!context || (isolationEnabled() && context.adminOnly !== Boolean(adminPasswordHash))) throw new Error("Session origin forbidden");
  const token = randomBytes(32).toString("base64url");
  const meta = await requestMeta();
  const remember = persistent && !adminPasswordHash;
  const ttl = adminPasswordHash ? ADMIN_TTL_MS : remember ? SESSION_TTL_MS : 12 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttl);
  const credential = adminPasswordHash ? adminCredential(adminPasswordHash) : null;
  await db.insert(schema.sessions).values({
    id: hashToken(token, context.subject), userId, userAgent: meta.userAgent, ipAddress: meta.ip, expiresAt, adminCredential: credential,
  });
  const jar = await cookies();
  jar.set(context.cookie, token, {
    httpOnly: true,
    sameSite: context.adminOnly ? "strict" : "lax",
    secure: context.adminOnly || env.NODE_ENV === "production",
    path: "/",
    ...(remember ? { expires: expiresAt } : {}),
  });
  // Nettoyage opportuniste des sessions expirées.
  if (Math.random() < 0.05) await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date())).catch(() => {});
}

export async function destroySession() {
  const context = await sessionContext();
  if (!context) return;
  const jar = await cookies();
  const token = jar.get(context.cookie)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token, context.subject))).catch(() => {});
  if (context.adminOnly) jar.set(context.cookie, "", { path: "/", httpOnly: true, secure: true, sameSite: "strict", maxAge: 0 });
  else jar.delete(context.cookie);
}

export async function destroyAllSessions(userId: number) {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

/** Utilisateur courant (mis en cache pour la durée de la requête). */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const context = await sessionContext();
  if (!context) return null;
  const jar = await cookies();
  const token = jar.get(context.cookie)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const id = hashToken(token, context.subject);
  const rows = await db
    .select({
      adminCredential: schema.sessions.adminCredential,
      adminPasswordHash: sql<string | null>`CASE WHEN ${schema.users.role} = 'admin' THEN ${schema.users.motDePasse} END`,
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
  if (isolationEnabled() && isAdmin !== context.adminOnly) return null;
  if (isAdmin) {
    const credential = row.adminCredential;
    if (!row.adminPasswordHash || !credential || !/^[a-f0-9]{64}$/.test(credential)
      || Date.now() - row.createdAt.getTime() >= ADMIN_TTL_MS
      || !timingSafeEqual(Buffer.from(credential), Buffer.from(adminCredential(row.adminPasswordHash)))) return null;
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
  if (!user) redirect("/admin/connexion");
  if (!user.isAdmin) redirect("/?acces=refuse");
  return user;
}

export async function clientIp(): Promise<string> {
  return (await requestMeta()).ip || "unknown";
}

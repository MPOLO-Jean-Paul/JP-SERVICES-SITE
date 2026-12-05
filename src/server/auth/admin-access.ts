import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { hashPassword } from "./password";

type AdminGrant = {
  email: string;
  fingerprint: string;
  mode: "bootstrap" | "recovery";
  expiresAt: number;
};

const grantSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  mode: z.enum(["bootstrap", "recovery"]),
  expiry: z.iso.datetime({ offset: true }),
});

export function readAdminGrant(now = Date.now()): AdminGrant | null {
  if (process.env.JP_PREVIEW_MODE === "1") return null;
  const config = grantSchema.safeParse({
    email: process.env.JP_ADMIN_SETUP_EMAIL,
    fingerprint: process.env.JP_ADMIN_SETUP_CODE_HASH,
    mode: process.env.JP_ADMIN_SETUP_MODE,
    expiry: process.env.JP_ADMIN_SETUP_EXPIRES_AT,
  });
  if (!config.success) return null;
  const { email, fingerprint, mode, expiry } = config.data;
  const expiresAt = Date.parse(expiry);
  if (!Number.isFinite(expiresAt) || expiresAt <= now || expiresAt - now > 24 * 60 * 60 * 1000) return null;
  return { email, fingerprint, mode, expiresAt };
}

export function verifyAdminCode(grant: AdminGrant, code: string) {
  if (!/^[a-f0-9]{48}$/.test(code)) return false;
  const digest = createHash("sha256").update(code).digest();
  return timingSafeEqual(Buffer.from(grant.fingerprint, "hex"), digest);
}

export async function redeemAdminGrant(grant: AdminGrant, password: string, ipAddress: string) {
  const motDePasse = await hashPassword(password);
  return db.transaction(async (tx) => {
    // Le même verrou PostgreSQL couvre toutes les initialisations, même sur des instances différentes.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(7123482654382026::bigint)`);
    if (grant.expiresAt <= Date.now()) return false;

    const [target] = await tx.select({ id: schema.users.id, role: schema.users.role }).from(schema.users)
      .where(eq(schema.users.email, grant.email)).for("update").limit(1);
    if (grant.mode === "bootstrap") {
      const [existing] = await tx.select({ id: schema.users.id }).from(schema.users)
        .where(eq(schema.users.role, "admin")).limit(1);
      if (existing) return false;
    } else if (target?.role !== "admin") {
      return false;
    }

    const [consumed] = await tx.insert(schema.adminAccessCodes).values({ fingerprint: grant.fingerprint })
      .onConflictDoNothing().returning({ fingerprint: schema.adminAccessCodes.fingerprint });
    if (!consumed) return false;

    let userId: number;
    if (target) {
      userId = target.id;
      await tx.update(schema.users).set({
        role: "admin", isActive: 1, motDePasse, resetToken: null, resetExpire: null, googleId: null, authProvider: "local",
      }).where(eq(schema.users.id, userId));
      await tx.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
    } else {
      const [created] = await tx.insert(schema.users).values({
        nom: "Administration", prenom: "JP-Services", email: grant.email, motDePasse, role: "admin", isActive: 1,
      }).returning({ id: schema.users.id });
      if (!created) throw new Error("Admin insert failed.");
      userId = created.id;
    }
    await tx.delete(schema.tempUsers).where(eq(schema.tempUsers.email, grant.email));
    await tx.insert(schema.auditLog).values({
      userId, action: `admin.access.${grant.mode}`, cible: `user:${userId}`, ipAddress,
    });
    return true;
  });
}

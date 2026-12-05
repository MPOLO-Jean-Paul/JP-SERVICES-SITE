import { createHash, randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { readAdminGrant, redeemAdminGrant, verifyAdminCode } from "@/server/auth/admin-access";
import { verifyPassword } from "@/server/auth/password";
import { db, schema } from "@/server/db";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

describe("configuration du code administrateur", () => {
  it("exige un code configuré, temporaire et réservé à un mode autorisé", () => {
    const now = Date.now();
    const code = randomBytes(24).toString("hex");
    vi.stubEnv("JP_ADMIN_SETUP_MODE", "bootstrap");
    vi.stubEnv("JP_ADMIN_SETUP_EMAIL", "Admin@jp-services.test");
    vi.stubEnv("JP_ADMIN_SETUP_CODE_HASH", digest(code));
    vi.stubEnv("JP_ADMIN_SETUP_EXPIRES_AT", new Date(now + 60_000).toISOString());
    vi.stubEnv("JP_PREVIEW_MODE", "0");
    try {
      const grant = readAdminGrant(now);
      expect(grant?.email).toBe("admin@jp-services.test");
      expect(grant && verifyAdminCode(grant, code)).toBe(true);
      expect(grant && verifyAdminCode(grant, randomBytes(24).toString("hex"))).toBe(false);
      expect(readAdminGrant(now + 60_000)).toBeNull();
      vi.stubEnv("JP_PREVIEW_MODE", "1");
      expect(readAdminGrant(now)).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe.skipIf(process.env.JP_TEST_ADMIN_DATABASE !== "1")("code administrateur dans PostgreSQL éphémère", () => {
  it("sérialise l’activation et révoque les anciennes sessions en récupération", async () => {
    const suffix = randomBytes(8).toString("hex");
    const email = `first-${suffix}@jp-services.test`;
    const otherEmail = `second-${suffix}@jp-services.test`;
    const grant = { email, fingerprint: digest(`first-${suffix}`), mode: "bootstrap" as const, expiresAt: Date.now() + 60_000 };
    const otherGrant = { ...grant, email: otherEmail, fingerprint: digest(`second-${suffix}`) };
    const recovery = { ...grant, fingerprint: digest(`recovery-${suffix}`), mode: "recovery" as const };
    const initial = "Initial-Exemple-2026";
    const updated = "Renouvele-Exemple-2026";
    let administratorEmail = email;

    try {
      const results = await Promise.all([
        redeemAdminGrant(grant, initial, "127.0.0.1"),
        redeemAdminGrant(otherGrant, initial, "127.0.0.1"),
      ]);
      expect(results.filter(Boolean)).toHaveLength(1);
      administratorEmail = results[0] ? email : otherEmail;
      const [admin] = await db.select().from(schema.users).where(eq(schema.users.email, administratorEmail));
      expect(admin?.role).toBe("admin");
      if (!admin) throw new Error("Administrateur de test manquant");

      const recoveryGrant = { ...recovery, email: administratorEmail };
      const sessionId = digest(`session-${suffix}`);
      await db.insert(schema.sessions).values({ id: sessionId, userId: admin.id, expiresAt: new Date(Date.now() + 60_000) });
      await db.update(schema.users).set({ isActive: 0, googleId: suffix, resetToken: digest(suffix) }).where(eq(schema.users.id, admin.id));

      expect(await redeemAdminGrant(recoveryGrant, updated, "127.0.0.1")).toBe(true);
      expect(await redeemAdminGrant(recoveryGrant, initial, "127.0.0.1")).toBe(false);
      expect(await db.select().from(schema.sessions).where(eq(schema.sessions.id, sessionId))).toHaveLength(0);

      const [recovered] = await db.select().from(schema.users).where(eq(schema.users.id, admin.id));
      expect(recovered?.isActive).toBe(1);
      expect(recovered?.googleId).toBeNull();
      expect(recovered?.resetToken).toBeNull();
      expect(await verifyPassword(updated, recovered?.motDePasse ?? "")).toBe(true);
    } finally {
      const targets = await db.select({ id: schema.users.id }).from(schema.users).where(inArray(schema.users.email, [email, otherEmail]));
      if (targets.length) await db.delete(schema.auditLog).where(inArray(schema.auditLog.userId, targets.map(({ id }) => id)));
      await db.delete(schema.users).where(inArray(schema.users.email, [email, otherEmail]));
      await db.delete(schema.adminAccessCodes).where(inArray(schema.adminAccessCodes.fingerprint, [grant.fingerprint, otherGrant.fingerprint, recovery.fingerprint]));
    }
  });
});

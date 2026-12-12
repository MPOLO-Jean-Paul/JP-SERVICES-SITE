import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { saveContactMessage, notifyContactMessage } from "@/server/services/contact-notifications";
import { ResendDeliveryError } from "@/server/mail/resend-api";

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock("@/server/mail/mailer", () => ({
  sendMail,
  mailDeliveryConfigured: () => true,
  layoutEmail: () => ({ text: "Notification de test", html: "<p>Notification de test</p>" }),
}));
vi.mock("@/env", async (load) => {
  const { env } = await load<typeof import("@/env")>();
  return { env: { ...env, ADMIN_NOTIFICATION_EMAIL: "equipe@example.test" } };
});

const fixture = { nom: "Contact fictif", email: "test@example.test", sujet: "Devis fictif", message: "Demande synthétique réservée au test." };
const isolated = [
  "postgres://jp:jp_ci_password@127.0.0.1:5432/jpservices",
  "postgres://jp:jp_ci_password@127.0.0.1:55432/jpservices_unit",
  "postgres://jp:jp_audit_local@127.0.0.1:5542/jp_audit",
  "postgres://jp:jp_audit_local@127.0.0.1:5542/jp_audit_unit",
].includes(process.env.DATABASE_URL ?? "");

describe.skipIf(!isolated || process.env.JP_TEST_ADMIN_DATABASE !== "1")("contact avec PostgreSQL isolé et messagerie simulée", () => {
  const ids: number[] = [];
  beforeEach(() => sendMail.mockReset().mockResolvedValue(true));
  afterEach(async () => {
    for (const id of ids.splice(0)) await db.delete(schema.messages).where(eq(schema.messages.id, id));
  });

  it("enregistre avant de notifier et refuse une relance après succès", async () => {
    const saved = await saveContactMessage(fixture);
    ids.push(saved.id);
    expect(saved.email).toBe("sent");
    await expect(notifyContactMessage(saved.id)).resolves.toBe("skipped");
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it("conserve le message après un refus et n’accorde qu’une relance concurrente", async () => {
    sendMail.mockRejectedValueOnce(new ResendDeliveryError(429));
    const saved = await saveContactMessage(fixture);
    ids.push(saved.id);
    expect(saved.email).toBe("failed");
    const [row] = await db.select().from(schema.messages).where(eq(schema.messages.id, saved.id));
    expect(row).toMatchObject({ message: fixture.message, notificationState: "failed" });
    const results = await Promise.all([notifyContactMessage(saved.id), notifyContactMessage(saved.id)]);
    expect(results.sort()).toEqual(["sent", "skipped"]);
    expect(sendMail).toHaveBeenCalledTimes(2);
  });

  it("garde un envoi ambigu visible et évite une seconde remise", async () => {
    sendMail.mockRejectedValueOnce(new Error("Délai dépassé"));
    const saved = await saveContactMessage(fixture);
    ids.push(saved.id);
    expect(saved.email).toBe("uncertain");
    await expect(notifyContactMessage(saved.id)).resolves.toBe("skipped");
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it("ne remet aucun e-mail si PostgreSQL refuse l’enregistrement", async () => {
    await expect(saveContactMessage({ ...fixture, nom: "A".repeat(121) })).rejects.toThrow();
    expect(sendMail).not.toHaveBeenCalled();
  });
});

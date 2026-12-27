import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { env } from "@/env";
import { adminUrl } from "@/server/security/host-policy";
import { db, schema } from "@/server/db";
import { layoutEmail, mailDeliveryConfigured, sendMail } from "@/server/mail/mailer";
import { ResendDeliveryError } from "@/server/mail/resend-api";

type ContactMessage = Pick<typeof schema.messages.$inferInsert, "nom" | "email" | "sujet" | "message">;

export async function saveContactMessage(message: ContactMessage) {
  const [saved] = await db.insert(schema.messages).values({ ...message, notificationState: "pending" })
    .returning({ id: schema.messages.id });
  if (!saved) throw new Error("Message non enregistré");
  const email = await notifyContactMessage(saved.id).catch(() => "uncertain" as const);
  return { id: saved.id, email };
}

export async function notifyContactMessage(id: number) {
  const table = schema.messages;
  // One caller owns the attempt. An interrupted or unconfirmed send remains locked.
  const [message] = await db.update(table).set({ notificationState: "sending", notificationAttemptAt: new Date() })
    .where(and(eq(table.id, id), inArray(table.notificationState, ["pending", "failed"]))).returning();
  if (!message) return "skipped";

  const recipient = env.ADMIN_NOTIFICATION_EMAIL ?? env.SMTP_FROM_ADDRESS;
  let state: "sent" | "failed" | "uncertain" = "failed";
  if (recipient && mailDeliveryConfigured()) {
    try {
      const mail = layoutEmail({
        title: `Nouveau message : ${message.sujet}`,
        intro: `${message.nom} (${message.email}) a écrit :\n\n${message.message}`,
        ctaLabel: "Ouvrir la boîte de réception",
        ctaUrl: adminUrl(`/admin/messages?id=${id}`),
      });
      if (await sendMail({ to: recipient, subject: `[Contact] ${message.sujet}`, replyTo: message.email, ...mail })) state = "sent";
    } catch (error) {
      // A timeout or ambiguous provider response may follow a successful handoff.
      const rejected = error instanceof ResendDeliveryError &&
        error.status >= 400 && error.status < 500 && ![408, 409].includes(error.status);
      const smtpCode = error instanceof Error && "responseCode" in error ? Number(error.responseCode) : 0;
      state = rejected || (smtpCode >= 400 && smtpCode < 600) ? "failed" : "uncertain";
    }
  }
  await db.update(table).set({ notificationState: state }).where(eq(table.id, id));
  return state;
}

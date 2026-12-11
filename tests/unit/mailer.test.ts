import { beforeEach, describe, expect, it, vi } from "vitest";
import { mailDeliveryConfigured, mailDeliveryProvider, sendMail } from "@/server/mail/mailer";

const { env, sendResendEmail, sendSmtpEmail, createTransport } = vi.hoisted(() => {
  const sendSmtpEmail = vi.fn().mockResolvedValue(undefined);
  return {
    env: {} as Record<string, string | number | undefined>,
    sendResendEmail: vi.fn().mockResolvedValue(undefined),
    sendSmtpEmail,
    createTransport: vi.fn(() => ({ sendMail: sendSmtpEmail })),
  };
});

vi.mock("@/env", () => ({ env }));
vi.mock("@/server/mail/resend-api", () => ({ sendResendEmail }));
vi.mock("nodemailer", () => ({ default: { createTransport } }));

const message = { to: "membre@example.test", subject: "Test", text: "Bonjour", html: "<p>Bonjour</p>" };

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(env, {
    NODE_ENV: "production",
    RESEND_API_KEY: undefined,
    SMTP_HOST: undefined,
    SMTP_USERNAME: undefined,
    SMTP_PASSWORD: undefined,
    SMTP_PORT: 587,
    SMTP_FROM_ADDRESS: "contact@example.test",
    SMTP_FROM_NAME: "JP-Services",
  });
});

describe("service de messagerie configuré", () => {
  it("utilise Resend lorsque le serveur SMTP est absent", async () => {
    env.RESEND_API_KEY = "cle-factice";
    expect(mailDeliveryProvider()).toBe("resend");
    expect(mailDeliveryConfigured()).toBe(true);
    await expect(sendMail(message)).resolves.toBe(true);
    expect(sendResendEmail).toHaveBeenCalledWith({ apiKey: "cle-factice", from: '"JP-Services" <contact@example.test>' }, message);
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("continue à utiliser SMTP lorsqu’il est le seul service configuré", async () => {
    env.SMTP_HOST = "smtp.example.test";
    expect(mailDeliveryProvider()).toBe("smtp");
    await expect(sendMail(message)).resolves.toBe(true);
    expect(sendSmtpEmail).toHaveBeenCalledWith(expect.objectContaining({ to: message.to, subject: message.subject }));
    expect(sendResendEmail).not.toHaveBeenCalled();
  });

  it("signale l’absence d’envoi si la configuration est incomplète", async () => {
    env.SMTP_HOST = "smtp.example.test";
    env.SMTP_USERNAME = "contact";
    expect(mailDeliveryProvider()).toBeNull();
    expect(mailDeliveryConfigured()).toBe(false);
    await expect(sendMail(message)).resolves.toBe(false);
    expect(sendResendEmail).not.toHaveBeenCalled();
    expect(sendSmtpEmail).not.toHaveBeenCalled();
  });
});

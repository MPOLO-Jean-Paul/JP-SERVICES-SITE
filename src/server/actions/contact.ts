"use server";
import { z } from "zod";
import { getLocale } from "next-intl/server";
import { db, schema } from "@/server/db";
import { rateLimit, rateLimitResult } from "@/server/security/rate-limit";
import { clientIp } from "@/server/auth/session";
import { recordContactConversion } from "@/server/services/campaign-conversions";
import { saveContactMessage } from "@/server/services/contact-notifications";

export type FormState = { status: "idle" | "success" | "error"; message?: string; values?: Record<string, string> };

const contactSchema = z.object({
  nom: z.string().trim().min(2, "Indiquez votre nom.").max(120),
  email: z.string().trim().toLowerCase().email("L’adresse e-mail n’est pas valide.").max(254),
  sujet: z.string().trim().min(3, "Indiquez un sujet.").max(180),
  message: z.string().trim().min(20, "Le message doit contenir au moins 20 caractères.").max(10_000, "Le message est trop long (10 000 caractères maximum)."),
});

export async function contactAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const en = await getLocale() === "en";
  const tr = (fr: string, enText: string) => en ? enText : fr;
  const savedMessage = tr("Votre message a bien été enregistré.", "Your message was saved.");
  const raw = { nom: String(formData.get("nom") ?? ""), email: String(formData.get("email") ?? ""), sujet: String(formData.get("sujet") ?? ""), message: String(formData.get("message") ?? "") };
  if (formData.get("website")) return { status: "success", message: savedMessage };
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: en ? "Check the required fields, your email address and the message length." : parsed.error.issues[0]?.message ?? "Vérifiez le formulaire.", values: raw };
  const rate = await rateLimitResult(`contact:${await clientIp()}`, 6, 3600);
  if (rate === "blocked") return { status: "error", message: tr("Trop de messages ont été envoyés. Réessayez plus tard.", "Too many messages were submitted. Try again later."), values: raw };
  try {
    if (rate === "unavailable") throw new Error("Limite de débit indisponible");
    const { email } = await saveContactMessage(parsed.data);
    await recordContactConversion(formData).catch(() => {});
    const notification = email === "sent"
      ? tr("Une notification par e-mail a été envoyée à notre équipe.", "An email notification was sent to our team.")
      : tr("Votre demande est disponible dans la boîte de réception de notre équipe. L’envoi de la notification e-mail n’a pas été confirmé.", "Your request is in our team's inbox. The email notification could not be confirmed.");
    return { status: "success", message: `${savedMessage} ${notification}` };
  } catch (error) {
    console.error("contact.save", error instanceof Error ? error.name : "inconnu");
    return { status: "error", message: tr("Votre message n’a pas pu être enregistré. Veuillez réessayer.", "Your message could not be saved. Please try again."), values: raw };
  }
}

import { SUPPORT_SUBJECTS } from "@/lib/constants";

const supportSchema = z.object({
  nom: z.string().trim().min(2, "Indiquez votre nom.").max(120),
  email: z.string().trim().toLowerCase().email("L’adresse e-mail n’est pas valide.").max(254),
  sujet: z.enum(Object.keys(SUPPORT_SUBJECTS) as [string, ...string[]]).catch("Autre"),
  message: z.string().trim().min(20, "Décrivez le problème en 20 caractères au moins.").max(8000, "La description est trop longue (8 000 caractères maximum)."),
});

export async function supportAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { nom: String(formData.get("nom") ?? ""), email: String(formData.get("email") ?? ""), sujet: String(formData.get("sujet") ?? "Connexion"), message: String(formData.get("message") ?? "") };
  if (formData.get("website")) return { status: "success", message: "Votre demande a bien été enregistrée." };
  const parsed = supportSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Vérifiez le formulaire.", values: raw };
  if (!(await rateLimit(`support:${await clientIp()}`, 5, 3600))) return { status: "error", message: "Trop de demandes ont été envoyées. Réessayez dans une heure.", values: raw };
  try {
    await db.insert(schema.supportTickets).values({ nom: parsed.data.nom, email: parsed.data.email, sujet: SUPPORT_SUBJECTS[parsed.data.sujet] ?? "Autre demande", message: parsed.data.message });
    return { status: "success", message: "Votre demande a bien été enregistrée. Notre équipe reviendra vers vous rapidement." };
  } catch (error) {
    console.error("support", error);
    return { status: "error", message: "Votre demande n’a pas pu être enregistrée. Veuillez réessayer.", values: raw };
  }
}

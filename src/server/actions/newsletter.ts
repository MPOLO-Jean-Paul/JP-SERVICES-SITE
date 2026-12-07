"use server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { rateLimit } from "@/server/security/rate-limit";
import { clientIp } from "@/server/auth/session";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { createHmac } from "node:crypto";
import { env } from "@/env";

import { NEWSLETTER_THEMES, type NewsletterTheme } from "@/lib/constants";

export type NewsletterState = { status: "idle" | "success" | "error"; message?: string; prefsUrl?: string };
export type NewsletterPrefsState = NewsletterState & { savedThemes?: string[] };

const schemaInput = z.object({ email: z.string().trim().toLowerCase().email().max(254), themes: z.array(z.enum(Object.keys(NEWSLETTER_THEMES) as [NewsletterTheme, ...NewsletterTheme[]])).default([]) });

export async function newsletterToken(email: string) {
  return createHmac("sha256", env.APP_SECRET).update(`newsletter:${email.toLowerCase().trim()}`).digest("hex").slice(0, 40);
}

export async function prefsUrlFor(email: string) {
  return `/newsletter/preferences?email=${encodeURIComponent(email)}&t=${await newsletterToken(email)}`;
}

export async function subscribeNewsletter(_prev: NewsletterState, formData: FormData): Promise<NewsletterState> {
  const t = await getTranslations("footer");
  const parsed = schemaInput.safeParse({ email: formData.get("email"), themes: formData.getAll("themes") });
  if (!parsed.success) return { status: "error", message: t("newsletterInvalidEmail") };
  if (formData.get("website")) return { status: "success", message: t("newsletterSubscribed") };
  const ip = await clientIp();
  if (!(await rateLimit(`newsletter:${ip}`, 6, 3600))) return { status: "error", message: t("newsletterLimit") };
  const { email, themes } = parsed.data;
  const themesValue = (themes.length || formData.get("explicitTopics") === "1" ? themes : Object.keys(NEWSLETTER_THEMES)).join(",");
  const ua = ((await headers()).get("user-agent") ?? "").slice(0, 255);
  try {
    await db
      .insert(schema.newsletterSubscribers)
      .values({ email, ipAddress: ip, userAgent: ua, statut: "actif", themes: themesValue })
      .onConflictDoUpdate({ target: schema.newsletterSubscribers.email, set: { statut: "actif", themes: themesValue, dateDesinscription: null } });
    return { status: "success", message: t("newsletterSubscribed"), prefsUrl: await prefsUrlFor(email) };
  } catch (error) {
    console.error("newsletter", error);
    return { status: "error", message: t("newsletterUnavailable") };
  }
}

export async function updateNewsletterPrefs(_prev: NewsletterPrefsState, formData: FormData): Promise<NewsletterPrefsState> {
  const t = await getTranslations("newsletterPreferences");
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const token = String(formData.get("t") ?? "");
  if (!email || token !== (await newsletterToken(email))) return { status: "error", message: t("invalidAction") };
  const action = String(formData.get("action") ?? "save");
  const themes = formData.getAll("themes").map(String).filter((theme) => Object.hasOwn(NEWSLETTER_THEMES, theme));
  try {
    if (action === "unsubscribe") {
      const [subscriber] = await db.update(schema.newsletterSubscribers)
        .set({ statut: "desinscrit", dateDesinscription: new Date() })
        .where(eq(schema.newsletterSubscribers.email, email))
        .returning({ themes: schema.newsletterSubscribers.themes });
      return { status: "success", message: t("unsubscribed"), savedThemes: subscriber?.themes.split(",").filter(Boolean) };
    }
    await db
      .insert(schema.newsletterSubscribers)
      .values({ email, statut: "actif", themes: themes.join(",") })
      .onConflictDoUpdate({ target: schema.newsletterSubscribers.email, set: { statut: "actif", themes: themes.join(","), dateDesinscription: null } });
    return { status: "success", message: t("saved"), savedThemes: themes };
  } catch (error) {
    console.error("newsletter prefs", error);
    return { status: "error", message: t("unavailable") };
  }
}

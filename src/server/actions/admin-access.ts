"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { readAdminGrant, redeemAdminGrant, verifyAdminCode } from "@/server/auth/admin-access";
import { adminPasswordPolicyError } from "@/server/auth/password";
import { adminRequestAllowed, clientIp } from "@/server/auth/session";
import { rateLimit } from "@/server/security/rate-limit";
import { env } from "@/env";
import { ADMIN_ORIGIN, isolationEnabled } from "@/server/security/host-policy";
import type { AuthState } from "./auth";

export async function adminAccessAction(_state: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getTranslations("auth.admin");
  const origin = (await headers()).get("origin");
  if (!await adminRequestAllowed(true) || origin !== (isolationEnabled() ? ADMIN_ORIGIN : new URL(env.APP_URL).origin)) return { error: t("unavailable") };
  const grant = readAdminGrant();
  if (!grant) return { error: t("unavailable") };

  const ip = await clientIp();
  if (!(await rateLimit(`admin-code:ip:${ip}`, 5, 900)) || !(await rateLimit(`admin-code:grant:${grant.fingerprint}`, 15, 900))) {
    return { error: (await getTranslations("common"))("tooManyRequests") };
  }
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const code = String(formData.get("code") ?? "").trim().toLowerCase();
  if (!verifyAdminCode(grant, code) || email !== grant.email) return { error: t("invalidCode") };

  const password = String(formData.get("mot_de_passe") ?? "");
  if (adminPasswordPolicyError(password)) return { error: t("passwordHint") };
  if (password !== formData.get("confirmer_mot_de_passe")) {
    return { error: (await getTranslations("auth.errors"))("mismatch") };
  }
  try {
    if (!(await redeemAdminGrant(grant, password, ip))) return { error: t("invalidCode") };
  } catch {
    console.error("admin-access: database operation failed");
    return { error: t("unavailable") };
  }
  redirect("/admin/connexion?actif=1");
}

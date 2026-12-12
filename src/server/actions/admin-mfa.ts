"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { authorizeEnrollment, finishAdminMfa } from "@/server/auth/admin-mfa";
import type { AuthState } from "./auth";

export async function verifyAdminFactorAction(_state: AuthState, form: FormData): Promise<AuthState> {
  const t = await getTranslations("auth.mfa");
  const raw = form.get("code");
  if (typeof raw !== "string" || raw.length > 80) return { error: t("invalid") };
  const code = raw.trim().toLowerCase().replace(/[ -]/g, "");
  const authorize = form.get("step") === "authorize";
  if (form.get("step") === "enroll" && form.get("saved_codes") !== "on") return { error: t("savedCodes") };
  let result: boolean | null | "limited";
  try {
    result = await (authorize ? authorizeEnrollment(code) : finishAdminMfa(code));
  } catch {
    console.error("Vérification administrateur indisponible.");
    return { error: t("unavailable") };
  }
  if (result === "limited") return { error: (await getTranslations("common"))("tooManyRequests") };
  if (!result) return { error: t("invalid") };
  redirect(authorize ? "/connexion/verification" : "/admin");
}

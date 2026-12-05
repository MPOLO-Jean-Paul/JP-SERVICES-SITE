"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { PasswordInput } from "@/components/auth/password-input";
import { Alert } from "@/components/ui/alert";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { adminAccessAction } from "@/server/actions/admin-access";

export function AdminAccessForm() {
  const t = useTranslations("auth");
  const [state, action] = useActionState(adminAccessAction, {});
  return (
    <form action={action} className="space-y-5">
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <Field label={t("email")} htmlFor="setup-email">
        <Input id="setup-email" name="email" type="email" autoComplete="username" required maxLength={254} />
      </Field>
      <Field label={t("admin.code")} htmlFor="setup-code">
        <Input id="setup-code" name="code" type="password" autoComplete="one-time-code" spellCheck={false} required minLength={48} maxLength={48} />
      </Field>
      <Field label={t("admin.newPassword")} htmlFor="setup-password">
        <PasswordInput id="setup-password" name="mot_de_passe" autoComplete="new-password" required minLength={14} maxLength={72} aria-describedby="admin-password-hint" />
      </Field>
      <p id="admin-password-hint" className="text-sm text-copy">{t("admin.passwordHint")}</p>
      <Field label={t("admin.confirmPassword")} htmlFor="setup-confirm">
        <PasswordInput id="setup-confirm" name="confirmer_mot_de_passe" autoComplete="new-password" required minLength={14} maxLength={72} />
      </Field>
      <SubmitButton variant="dark" className="w-full" size="lg">{t("admin.submit")}</SubmitButton>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { verifyAdminFactorAction } from "@/server/actions/admin-mfa";

export function FactorForm({ mode }: { mode: "authorize" | "enroll" | "verify" }) {
  const t = useTranslations("auth.mfa");
  const [state, action] = useActionState(verifyAdminFactorAction, {});
  return (
    <form action={action} className="space-y-5">
      {state.error && <Alert tone="danger">{state.error}</Alert>}
      <input type="hidden" name="step" value={mode} />
      <Field label={t(mode === "authorize" ? "enrollmentCode" : mode === "enroll" ? "totpCode" : "factorCode")} htmlFor="factor-code">
        <Input id="factor-code" name="code" required maxLength={mode === "authorize" ? 80 : 30}
          autoComplete={mode === "authorize" ? "off" : "one-time-code"} inputMode={mode === "enroll" ? "numeric" : "text"}
          spellCheck={false} autoCapitalize="none" />
      </Field>
      {mode === "enroll" && (
        <label className="flex items-start gap-2 text-sm">
          <input name="saved_codes" type="checkbox" required className="mt-1" />
          {t("savedCodes")}
        </label>
      )}
      <SubmitButton variant="dark" className="w-full" size="lg">{t("continue")}</SubmitButton>
    </form>
  );
}

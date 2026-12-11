"use client";
import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { adminLoginAction, loginAction, type AuthState } from "@/server/actions/auth";
import { Field, Input } from "@/components/ui/form";
import { PasswordInput } from "@/components/auth/password-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/alert";

export function LoginForm({ redirectTo, admin = false }: { redirectTo: string; admin?: boolean }) {
  const t = useTranslations("auth");
  const [state, action] = useActionState<AuthState, FormData>(admin ? adminLoginAction : loginAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <input type="hidden" name="redirect_to" value={redirectTo} />
      <Field label={t("email")} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" placeholder="nom@exemple.com" required maxLength={254} defaultValue={state.values?.email} inputMode="email" />
      </Field>
      <Field label={t("password")} htmlFor="mot_de_passe">
        <PasswordInput id="mot_de_passe" name="mot_de_passe" autoComplete="current-password" required maxLength={512} />
      </Field>
      {!admin ? <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <label className="jp-remember inline-flex cursor-pointer select-none items-center gap-2.5 text-copy">
          <input type="checkbox" name="remember" defaultChecked className="jp-remember-box" />
          <span>{t("remember")}</span>
        </label>
        <Link href="/mot-de-passe-oublie" className="font-medium text-primary hover:underline">
          {t("forgot")}
        </Link>
      </div> : null}
      <SubmitButton variant="dark" className="w-full" size="lg">
        {t("loginButton")} <ArrowRight />
      </SubmitButton>
    </form>
  );
}

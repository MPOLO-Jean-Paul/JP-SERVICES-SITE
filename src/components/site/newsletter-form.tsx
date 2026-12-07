"use client";
import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { NEWSLETTER_THEMES, type NewsletterTheme } from "@/lib/constants";
import { MaterialIcon } from "@/components/ui/material-symbol";
import { subscribeNewsletter, type NewsletterState } from "@/server/actions/newsletter";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";

const themes = Object.keys(NEWSLETTER_THEMES) as NewsletterTheme[];

export function NewsletterForm() {
  const t = useTranslations("footer");
  const [state, action] = useActionState<NewsletterState, FormData>(subscribeNewsletter, { status: "idle" });
  return (
    <form action={action} className="space-y-3" aria-label={t("newsletterTitle")}>
      <input type="hidden" name="explicitTopics" value="1" />
      {state.status !== "idle" ? (
        <Alert tone={state.status === "success" ? "success" : "danger"}>
          {state.message}
          {state.prefsUrl ? (
            <>
              {" "}
              <Link href={state.prefsUrl} className="font-semibold underline underline-offset-4">
                {t("newsletterManage")}
              </Link>
            </>
          ) : null}
        </Alert>
      ) : null}
      <div className="jp-newsletter-fields">
        <div className="min-w-0">
          <label className="sr-only" htmlFor="newsletter-email">{t("newsletterEmail")}</label>
          <input
            id="newsletter-email"
            type="email"
            name="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder={t("newsletterEmail")}
            data-email-error={t("newsletterInvalidEmail")}
            className="field"
          />
        </div>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <SubmitButton variant="dark" className="jp-footer-primary">
          {t("newsletterSubmit")} <MaterialIcon name="arrow_forward" size={16} />
        </SubmitButton>
      </div>
      <fieldset className="flex flex-wrap gap-1.5">
        <legend className="mb-1.5 text-xs font-semibold text-copy">{t("newsletterTopicsLabel")}</legend>
        {themes.map(theme => (
          <label key={theme} className="jp-newsletter-topic">
            <input type="checkbox" name="themes" value={theme} defaultChecked className="size-3.5 shrink-0 accent-[var(--primary)]" />
            {t(`newsletterTopics.${theme}`)}
          </label>
        ))}
      </fieldset>
      <p className="text-xs text-muted">{t("newsletterNote")}</p>
    </form>
  );
}

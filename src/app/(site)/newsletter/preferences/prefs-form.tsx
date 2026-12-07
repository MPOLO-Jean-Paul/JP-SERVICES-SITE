"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { updateNewsletterPrefs, type NewsletterPrefsState } from "@/server/actions/newsletter";
import { Checkbox } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/alert";
import { NEWSLETTER_THEMES, type NewsletterTheme } from "@/lib/constants";

const allThemes = Object.keys(NEWSLETTER_THEMES) as NewsletterTheme[];

export function PrefsForm({ email, token, themes }: { email: string; token: string; themes?: string[] }) {
  const t = useTranslations("newsletterPreferences");
  const tt = useTranslations("footer.newsletterTopics");
  const [state, action] = useActionState<NewsletterPrefsState, FormData>(updateNewsletterPrefs, { status: "idle" });
  const selected = state.savedThemes ?? themes ?? allThemes;
  return (
    <form action={action} className="space-y-5" aria-label={t("formLabel")}>
      {state.status !== "idle" ? <Alert tone={state.status === "success" ? "success" : "danger"}>{state.message}</Alert> : null}
      <input type="hidden" name="email" value={email} /><input type="hidden" name="t" value={token} />
      <fieldset className="space-y-3" key={selected.join(",")}>
        <legend className="label">{t("topics")}</legend>
        {allThemes.map(theme => (
          <Checkbox key={theme} name="themes" value={theme} defaultChecked={selected.includes(theme)} label={tt(theme)} />
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <SubmitButton name="action" value="save" className="jp-wrap-button min-h-11">{t("save")}</SubmitButton>
        <SubmitButton name="action" value="unsubscribe" variant="outline" className="jp-wrap-button min-h-11">{t("unsubscribe")}</SubmitButton>
      </div>
    </form>
  );
}

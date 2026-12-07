"use client";
import { useActionState, useState } from "react";
import { updateNewsletterPrefs, type NewsletterState } from "@/server/actions/newsletter";
import { Checkbox } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/alert";

const THEMES: Array<[string, string]> = [["formations", "Formations"], ["formations_en_ligne", "Formations en ligne"], ["logiciels", "Logiciels"], ["actualites", "Actualités"], ["offres", "Offres & promotions"]];

export function PrefsForm({ email, token, themes }: { email: string; token: string; themes?: string[] }) {
  const [state, action] = useActionState<NewsletterState, FormData>(updateNewsletterPrefs, { status: "idle" });
  const [selected, setSelected] = useState(() => themes ?? THEMES.map(([key]) => key));
  return (
    <form action={action} className="space-y-5" aria-label="Préférences de la newsletter">
      {state.status !== "idle" ? <Alert tone={state.status === "success" ? "success" : "danger"}>{state.message}</Alert> : null}
      <input type="hidden" name="email" value={email} /><input type="hidden" name="t" value={token} />
      <fieldset className="space-y-3">
        <legend className="label">Thèmes qui vous intéressent</legend>
        {THEMES.map(([key, label]) => (
          <Checkbox key={key} name="themes" value={key} checked={selected.includes(key)} label={label}
            onChange={(event) => {
              const checked = event.currentTarget.checked;
              setSelected(previous => checked ? [...previous, key] : previous.filter(theme => theme !== key));
            }} />
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <SubmitButton name="action" value="save" className="jp-wrap-button">Enregistrer mes préférences</SubmitButton>
        <SubmitButton name="action" value="unsubscribe" variant="outline" className="jp-wrap-button">Me désinscrire</SubmitButton>
      </div>
    </form>
  );
}

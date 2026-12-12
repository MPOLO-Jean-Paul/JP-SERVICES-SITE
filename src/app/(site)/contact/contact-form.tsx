"use client";
import { useLocale } from "next-intl";
import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { contactAction, type FormState } from "@/server/actions/contact";
import { Field, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/alert";

export function ContactForm({ initialSubject = "", campaign = "", source = "" }: { initialSubject?: string; campaign?: string; source?: string }) {
  const locale = useLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const [state, action] = useActionState<FormState, FormData>(contactAction, { status: "idle" });
  const v = state.values ?? {};
  return (
    <form action={action} className="jp-public-form min-w-0 space-y-5" noValidate>
      {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
      {state.status === "success" ? <Alert tone="success">{state.message}</Alert> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={tr("Nom complet", "Full name")} htmlFor="nom">
          <Input id="nom" name="nom" required maxLength={120} autoComplete="name" placeholder={tr("Votre nom complet", "Your full name")} defaultValue={v.nom} />
        </Field>
        <Field label={tr("Adresse e-mail", "Email address")} htmlFor="email">
          <Input id="email" name="email" type="email" required maxLength={254} autoComplete="email" placeholder={tr("nom@exemple.com", "name@example.com")} defaultValue={v.email} />
        </Field>
      </div>
      <Field label={tr("Sujet", "Subject")} htmlFor="sujet">
        <Input id="sujet" name="sujet" required maxLength={180} placeholder={tr("Objet de votre demande", "Subject of your request")} defaultValue={v.sujet ?? initialSubject} />
      </Field>
      <Field label="Message" htmlFor="message" hint={tr("Entre 20 et 10 000 caractères.", "Between 20 and 10,000 characters.")}>
        <Textarea id="message" name="message" rows={7} required minLength={20} maxLength={10000} defaultValue={v.message} />
      </Field>
      {campaign && <><input type="hidden" name="jp_campaign" value={campaign}/><input type="hidden" name="utm_source" value={source}/></>}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="flex justify-end">
        <SubmitButton variant="dark" size="lg">
          {tr("Envoyer le message", "Send message")} <ArrowRight />
        </SubmitButton>
      </div>
    </form>
  );
}

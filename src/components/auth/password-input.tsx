"use client";
import { useState } from "react";
import { useLocale } from "next-intl";
import { Check, Eye, EyeOff, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/form";


/**
 * Champ mot de passe : affichage du texte, alerte « majuscules activées » et, avec `strength`,
 * critères de robustesse vérifiés pendant la saisie.
 */
export function PasswordInput({ strength = false, onChange, onKeyUp, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { strength?: boolean }) {
  const en = useLocale() === "en";
  const minimum = Math.max(8, props.minLength ?? 8);
  const rules: Array<[string, (v: string) => boolean]> = [
    [en ? `At least ${minimum} characters` : `${minimum} caractères minimum`, (v) => v.length >= minimum],
    [en ? "Uppercase letter" : "Une majuscule", (v) => /[A-Z]/.test(v)],
    [en ? "Lowercase letter" : "Une minuscule", (v) => /[a-z]/.test(v)],
    [en ? "A digit" : "Un chiffre", (v) => /\d/.test(v)],
  ];
  const [show, setShow] = useState(false);
  const [value, setValue] = useState(String(props.defaultValue ?? ""));
  const [caps, setCaps] = useState(false);
  const passed = rules.filter(([, test]) => test(value)).length;
  const level = value ? passed : 0;
  return (
    <>
      <div className="relative">
        <Input
          {...props}
          data-strength={strength ? "" : undefined}
          type={show ? "text" : "password"}
          className="pr-14"
          onChange={(e) => { setValue(e.target.value); onChange?.(e); }}
          onKeyUp={(e) => { setCaps(e.getModifierState?.("CapsLock") ?? false); onKeyUp?.(e); }}
          onBlur={() => setCaps(false)}
        />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? (en ? "Hide password" : "Masquer le mot de passe") : (en ? "Show password" : "Afficher le mot de passe")} aria-pressed={show} className="jp-password-visibility absolute right-1.5 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-panel-2 hover:text-ink">
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {caps ? <p className="jp-caps-warning" role="status"><TriangleAlert aria-hidden className="size-3.5" />{en ? "Caps Lock is on." : "Les majuscules sont activées."}</p> : null}
      {strength ? (
        <div className="jp-strength" data-level={level} aria-live="polite">
          {!value ? (
            <p className="text-xs leading-relaxed text-copy">
              {en ? `At least ${minimum} characters, including uppercase, lowercase and a digit.` : `${minimum} caractères minimum, avec majuscule, minuscule et chiffre.`}
            </p>
          ) : passed === rules.length ? (
            <p className="flex items-center gap-2 text-xs text-copy"><Check aria-hidden className="size-3.5" />{en ? "All four criteria met." : "Les quatre critères sont respectés."}</p>
          ) : (
            <ul>
              {rules.map(([label, test]) => {
                const ok = test(value);
                return <li key={label} data-ok={ok}><Check aria-hidden className="size-3.5" /><span>{label}</span><span className="sr-only">{ok ? (en ? " : met" : " : respecté") : (en ? " : required" : " : à compléter")}</span></li>;
              })}
            </ul>
          )}
        </div>
      ) : null}
    </>
  );
}

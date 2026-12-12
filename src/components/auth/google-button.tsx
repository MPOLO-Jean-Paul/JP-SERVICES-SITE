"use client";
import Script from "next/script";
import { preconnect, preload } from "react-dom";
import { useContext, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { googleLoginAction } from "@/server/actions/auth";
import { Alert } from "@/components/ui/alert";
import { CspNonceContext } from "@/components/providers";

const GOOGLE_SCRIPT = "https://accounts.google.com/gsi/client";

declare global {
  interface Window {
    google?: { accounts: { id: { initialize: (c: Record<string, unknown>) => void; renderButton: (el: HTMLElement, o: Record<string, unknown>) => void } } };
  }
}

export function GoogleButton({ clientId, redirectTo }: { clientId: string; redirectTo?: string }) {
  // Hints are emitted during SSR on the two auth pages only. The SDK still runs
  // after hydration, without waiting for window.load or idle time.
  preconnect("https://accounts.google.com");
  preload(GOOGLE_SCRIPT, { as: "script" });

  const nonce = useContext(CspNonceContext);
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const en = locale === "en";

  // A stalled network must not leave an unexplained empty area. Late successful
  // SDK loads can still replace this message with the actual Google button.
  useEffect(() => {
    if (rendered) return;
    const timer = window.setTimeout(() => setUnavailable(true), 15000);
    return () => window.clearTimeout(timer);
  }, [rendered]);

  useEffect(() => {
    const element = ref.current;
    const google = window.google;
    if (!ready || !element || !google) return;
    let active = true;
    let width = 0;
    const loaded = (event: Event) => {
      if (active && event.target instanceof HTMLIFrameElement && element.contains(event.target)) {
        setRendered(true);
        setUnavailable(false);
      }
    };
    element.addEventListener("load", loaded, true);
    google.accounts.id.initialize({
      client_id: clientId,
      ux_mode: "popup",
      callback: (res: { credential?: string }) => {
        if (!res.credential || !active) return;
        const credential = res.credential;
        setError(null);
        startTransition(async () => {
          try {
            const out = await googleLoginAction(credential, redirectTo);
            if (out.error) setError(out.error);
            else if (out.redirect) router.push(out.redirect);
          } catch {
            setError(en ? "Google sign-in could not be completed. Please try again." : "La connexion Google n’a pas abouti. Veuillez réessayer.");
          }
        });
      },
    });
    const render = () => {
      const available = Math.min(400, Math.floor(element.clientWidth));
      if (!available || width === available) return;
      width = available;
      try {
        element.replaceChildren();
        google.accounts.id.renderButton(element, { theme: resolvedTheme === "dark" ? "filled_black" : "outline", size: "large", width, text: "continue_with", locale, shape: "rectangular" });
      } catch {
        setUnavailable(true);
      }
    };
    // Avoid a synchronous state update during the effect, including SDK errors.
    const frame = requestAnimationFrame(render);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(render);
    observer?.observe(element);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      element.removeEventListener("load", loaded, true);
    };
  }, [ready, clientId, locale, resolvedTheme, redirectTo, router, en]);

  return (
    <div className="space-y-3">
      <Script src={GOOGLE_SCRIPT} nonce={nonce} strategy="afterInteractive" onReady={() => { if (window.google?.accounts.id) setReady(true); else setUnavailable(true); }} onError={() => setUnavailable(true)} />
      <div className="relative flex items-center gap-3 text-xs uppercase tracking-wider text-muted">
        <span className="h-px flex-1 bg-line" /> {t("or")} <span className="h-px flex-1 bg-line" />
      </div>
      <div className="relative mx-auto min-h-11 w-full max-w-[400px]" data-testid="google-auth-slot" aria-busy={(!rendered && !unavailable) || pending}>
        {!rendered ? <div role="status" className="pointer-events-none absolute inset-0 flex min-h-11 items-center justify-center gap-2 rounded-md border border-line bg-panel px-3 text-center text-xs text-copy">
          {!unavailable ? <><span aria-hidden="true" className="size-4 shrink-0 rounded-full border-2 border-line border-t-primary motion-safe:animate-spin" />{en ? "Loading Google sign-in…" : "Chargement de la connexion Google…"}</> : (en ? "Google sign-in is temporarily unavailable." : "Connexion Google temporairement indisponible.")}
        </div> : null}
        <div ref={ref} className="relative z-10 flex min-h-11 w-full justify-center" aria-label={t("google")} />
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}

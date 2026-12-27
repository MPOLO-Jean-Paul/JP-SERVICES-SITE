import { FormAssist } from "@/components/site/form-assist";
import { AuthAside } from "@/components/auth/auth-aside";
import Link from "next/link";
import { headers } from "next/headers";
import { publicHref, surfaceOf, isolationEnabled } from "@/server/security/host-policy";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { ThemeMenu } from "@/components/site/theme-menu";
import { LanguageMenu } from "@/components/site/language-menu";
import { getSettings } from "@/server/services/settings";
import { CookieConsent } from "@/components/site/cookie-consent";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const [tc, s, locale] = await Promise.all([getTranslations("common"), getSettings(), getLocale()]);
  const en = locale === "en";
  const fromAdmin = isolationEnabled() && surfaceOf(await headers()) === "admin";
  const navHref = (path: string) => fromAdmin ? publicHref(path) : path;
  const links = [
    ["/conditions", en ? "Terms of use" : "Conditions d’utilisation"],
    ["/confidentialite", en ? "Privacy policy" : "Politique de confidentialité"],
    ["/cookies", en ? "Cookies" : "Cookies"],
    ["/aide", en ? "Help centre" : "Centre d’aide"],
  ] as const;
  return (
    <>
    <FormAssist />
    <div className="jp-auth-workspace grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="jp-auth-aside relative hidden overflow-hidden text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link href={navHref("/")} className="relative z-10 flex items-center gap-3 text-[12px] font-semibold tracking-[.12em]" aria-label="JP-Services — Accueil">
          <LogoMark className="size-10" />
        </Link>
        <AuthAside badge={s.auth_showcase_badge || undefined} title={s.auth_showcase_title || undefined} />
        <p className="relative z-10 text-[11px] font-medium text-white/50">© {new Date().getFullYear()} JP-Services · Lubumbashi</p>
      </aside>
      <div className="jp-auth-pane flex flex-col">
        <header className="jp-auth-topbar flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-10 sm:py-4">
          <Link href={navHref("/")} className="inline-flex min-h-11 items-center gap-2 rounded-full pr-2 text-sm font-medium text-copy transition hover:text-ink" aria-label={tc("backHome")}>
            <ArrowLeft className="size-4" />
            <span className="lg:hidden"><LogoMark className="size-8" /></span>
            <span className="hidden lg:inline">{tc("backHome")}</span>
          </Link>
          <div className="flex items-center gap-1">
            <LanguageMenu />
            <ThemeMenu />
          </div>
        </header>
        <main id="main-content" className="jp-auth-main flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
          <div className="jp-auth-content">
            {children}
            <nav aria-label={en ? "Account policies and help" : "Informations et aide sur le compte"} className="jp-auth-legal">
              {links.map(([href, label]) => <Link key={href} href={navHref(href)}>{label}</Link>)}
            </nav>
          </div>
        </main>
      </div>
      <CookieConsent />
    </div>
    </>
  );
}

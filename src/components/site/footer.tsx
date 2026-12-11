import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { MaterialIcon } from "@/components/ui/material-symbol";
import { LogoMark } from "@/components/brand/logo";
import { Facebook, Linkedin, TikTok, Youtube } from "@/components/brand/social-icons";
import { getCurrentUser } from "@/server/auth/session";
import { getSettings } from "@/server/services/settings";
import { servicesHref } from "@/lib/services-url";
import { NewsletterForm } from "./newsletter-form";
import { OpenCookiesButton } from "./cookie-consent";
import { LanguageMenu } from "./language-menu";
import { PwaInstall } from "./pwa-install";
import { FooterGroup } from "./footer-group";

export async function SiteFooter() {
  const [t, tn, tc, user, s, locale] = await Promise.all([getTranslations("footer"), getTranslations("nav"), getTranslations("common"), getCurrentUser(), getSettings(), getLocale()]);
  const preview = process.env.JP_PREVIEW_MODE === "1";
  const year = new Date().getFullYear();
  const socials = [
    { href: s.social_facebook, label: "Facebook", Icon: Facebook },
    { href: s.social_linkedin, label: "LinkedIn", Icon: Linkedin },
    { href: s.social_youtube, label: "YouTube", Icon: Youtube },
    { href: s.social_tiktok, label: "TikTok", Icon: TikTok },
  ].filter((x) => x.href);

  const cols = [
    {
      title: t("learnCol"),
      links: [
        { href: "/formations", label: t("allTrainings") },
        { href: "/formations-en-ligne", label: tn("live") },
        { href: "/logiciels", label: t("softwareDownload") },
        { href: "/scolia", label: tn("scolia") },
        ...(user ? [{ href: "/abonnements", label: tn("myTrainings") }] : []),
        { href: "/aide", label: tn("help") },
      ],
    },
    {
      title: t("servicesCol"),
      links: [
        { href: servicesHref("footer"), label: tn("ourServices") },
        { href: "/projets", label: tn("projects") },
        { href: "/forum", label: tn("forum") },
        { href: "/actualites", label: tn("news") },
        { href: "/partenariat", label: tn("partnership") },
        { href: "/a-propos", label: t("mission") },
      ],
    },
    {
      title: t("accountCol"),
      links: user
        ? [
            { href: "/profil", label: tn("profile") },
            { href: "/profil/modifier", label: tn("settings") },
            { href: "/notifications", label: tn("notifications") },
            { href: "/mes-projets", label: tn("myProjects") },
          ]
        : preview
          ? [
              { href: "/contact", label: tn("contact") },
              { href: "/aide", label: tn("help") },
              { href: "/formations", label: tn("formations") },
            ]
          : [
              { href: "/inscription", label: t("createAccount") },
              { href: "/connexion", label: tn("login") },
              { href: "/mot-de-passe-oublie", label: t("forgot") },
            ],
    },
  ];

  return (
    <footer className="jp-site-footer jp-editorial-footer border-t">
      <div className="shell jp-footer-intro">
        <div className="jp-footer-prompt">
          <h2 className="jp-footer-title">{preview ? (locale === "en" ? "Let’s talk about your project." : "Parlons de votre projet.") : t("ctaTitle")}</h2>
          <p className="mt-4 max-w-lg text-sm leading-7 text-copy">{preview ? (locale === "en" ? "Explore our services and tell us what you want to build or learn." : "Découvrez nos services et présentez-nous ce que vous souhaitez apprendre ou réaliser.") : t("ctaText")}</p>
          <div className="jp-footer-actions mt-6 flex flex-wrap gap-2.5">
            <Link href={preview ? "/contact" : user ? "/formations" : "/inscription"} className="jp-footer-primary">
              {preview ? tn("contact") : user ? t("ctaPrimaryLogged") : t("ctaPrimary")} <MaterialIcon name="arrow_forward" size={20} className="size-4" />
            </Link>
            <Link href={preview ? "/formations" : "/contact"} className="jp-footer-secondary">
              {preview ? tn("formations") : t("ctaSecondary")}
            </Link>
          </div>
        </div>
        <section id="newsletter" aria-labelledby="jp-footer-newsletter-title" className="jp-footer-newsletter">
          <h2 id="jp-footer-newsletter-title" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <MaterialIcon name="mail" size={21} className="shrink-0 text-primary" />
            {t("newsletterKicker")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-copy">{t("newsletterTitle")}</p>
          <div className="mt-4">
            <NewsletterForm />
          </div>
        </section>
      </div>

      <div className="shell jp-footer-directory">
        <div className="jp-footer-brand">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight" aria-label={`JP-Services — ${tc("home")}`}>
            <LogoMark className="size-9" />
            <span>JP-Services</span>
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-copy">{t("brandText")}</p>
          <p className="mt-3 break-words text-xs font-medium text-muted">{s.contact_adresse}</p>
          {socials.length ? (
            <nav className="mt-4 flex flex-wrap gap-2" aria-label={t("followCol")}>
              {socials.map(({ href, label, Icon }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border bg-panel text-copy transition hover:border-line-strong hover:text-ink">
                  <Icon className="size-4" />
                </a>
              ))}
            </nav>
          ) : null}
          <PwaInstall variant="text" className="mt-3 min-h-11" />
        </div>
        {cols.map(col => <FooterGroup key={col.title} title={col.title} links={col.links} />)}
      </div>

      <div className="border-t border-line">
        <div className="shell jp-footer-bottom text-xs text-muted">
          <p>
            © {year} JP‑Services · {t("rights")}
          </p>
          <nav aria-label={t("legalNav")} className="jp-footer-legal">
            <Link href="/conditions" className="hover:text-ink">
              {t("terms")}
            </Link>
            <Link href="/confidentialite" className="hover:text-ink">
              {t("dataProtection")}
            </Link>
            <Link href="/cookies" className="hover:text-ink">
              {t("cookiesPolicy")}
            </Link>
            <OpenCookiesButton className="hover:text-ink">{t("manageCookies")}</OpenCookiesButton>
            <Link href="/contact" className="hover:text-ink">
              {tn("contact")}
            </Link>
          </nav>
          <div><LanguageMenu variant="select" /></div>
        </div>
      </div>
    </footer>
  );
}

"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { ANNOUNCEMENT_COOKIE, announcementKey } from "@/lib/announcement";

/**
 * Bandeau d’annonce. Affiché dès le rendu serveur (aucun décalage de mise en page) ;
 * la fermeture est mémorisée pour la session dans un cookie lu côté serveur,
 * et le bandeau se replie en douceur.
 */
export function AnnouncementBar({ text, href, label }: { text: string; href: string; label: string }) {
  const t = useTranslations("nav");
  const [closing, setClosing] = useState(false);
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const external = /^https?:\/\//i.test(href);
  const dismiss = () => {
    document.cookie = `${ANNOUNCEMENT_COOKIE}=${announcementKey(text)}; path=/; SameSite=Lax`;
    setClosing(true);
  };
  return (
    <aside
      className="jp-announcement relative z-30 border-b bg-brand-950 text-white"
      data-closing={closing}
      aria-label={t("announcement")}
      inert={closing}
      onTransitionEnd={(e) => { if (closing && e.propertyName === "grid-template-rows") setHidden(true); }}
    >
      <div className="jp-announcement-inner">
        <div className="shell jp-announcement-row">
          <span className="jp-announcement-tag rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/80 ring-1 ring-white/15">{t("announcementNew")}</span>
          <p className="jp-announcement-text text-white/85">{text}</p>
          {external ? (
            <a href={href} className="jp-announcement-link" target="_blank" rel="noopener noreferrer">
              <span>{label}</span> <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <Link href={href} className="jp-announcement-link">
              <span>{label}</span> <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
            </Link>
          )}
          <button type="button" aria-label={t("announcementClose")} className="jp-announcement-close" onClick={dismiss}>
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}

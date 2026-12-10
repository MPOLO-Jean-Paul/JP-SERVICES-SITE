import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { RingVisual, type Tone } from "./ring-visual";

export type Crumb = { href?: string; label: string };

export function Breadcrumbs({ items, locale = "fr" }: { items: Crumb[]; locale?: string }) {
  return (
    <nav aria-label={locale === "en" ? "Breadcrumb" : "Fil d’Ariane"} className="jp-breadcrumb">
      <ol>
        <li><Link href="/">{locale === "en" ? "Home" : "Accueil"}</Link></li>
        {items.map((item) => (
          <li key={item.href ?? item.label}>
            <ChevronRight size={14} aria-hidden="true" />
            {item.href ? <Link href={item.href}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({ title, icon: Icon, crumbs, text, actions, illustration, tone, className, badges, meta, detail, locale = "fr" }: {
  title: string;
  icon?: LucideIcon;
  crumbs?: Crumb[];
  text?: string;
  actions?: React.ReactNode;
  /** Illustration JP-Services affichée à droite (chemin dans /illustrations). */
  illustration?: string;
  tone?: Tone;
  className?: string;
  badges?: React.ReactNode;
  meta?: React.ReactNode;
  detail?: boolean;
  locale?: string;
}) {
  return <header className={cn("jp-page-heading border-b", detail && "jp-page-heading-detail", className)}>
    <div className={cn(detail ? "shell-narrow" : "shell", "jp-page-heading-layout")}>
      <div className="jp-page-heading-copy min-w-0">
        <Breadcrumbs locale={locale} items={crumbs ?? [{ label: title }]} />
        {badges ? <div className="jp-page-heading-badges">{badges}</div> : null}
        <div className="jp-page-heading-title">
          {Icon && !illustration && !detail ? <span className="jp-page-heading-icon"><Icon aria-hidden="true" /></span> : null}
          <h1>{title}</h1>
        </div>
        {text ? <p className="jp-page-heading-lead">{text}</p> : null}
        {meta ? <div className="jp-page-heading-meta">{meta}</div> : null}
      </div>
      {actions ? <div className="jp-page-heading-actions">{actions}</div> : null}
      {illustration ? <RingVisual src={illustration} tone={tone} size="md" className="jp-page-heading-art" /> : null}
    </div>
  </header>;
}

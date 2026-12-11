"use client";
import { useLocale } from "next-intl";
import { useCatalogueUrl } from "@/components/site/use-catalogue-url";
import { SOFTWARE_DEFAULTS, hasCatalogueFilters, queryChoice } from "@/lib/catalogue-url";
import { useDeferredValue, useId, useMemo } from "react";
import { ArrowDownToLine, Calendar, ExternalLink, HardDrive, MonitorSmartphone, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { cn, formatBytes, formatDate } from "@/lib/utils";

export type SoftwareItem = { id: number; nom: string; description: string; version: string; taille: number; plateforme: string; licence: string; image: string; telechargements: number; misAJour: string; categorieSlug: string; categorieNom: string; external: boolean; hasFile: boolean };
export type CategoryChip = { slug: string; nom: string; count: number };

export function SoftwareCatalog({ items, categories, platforms }: { items: SoftwareItem[]; categories: CategoryChip[]; platforms: string[] }) {
  const locale = useLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const filterId = useId();
  const {params,update} = useCatalogueUrl(SOFTWARE_DEFAULTS);
  const q = (params.get("q") ?? "").slice(0,160);
  const cat = queryChoice(params.get("categorie"),["all",...categories.map(c=>c.slug)],"all");
  const platform = queryChoice(params.get("plateforme"),["all",...platforms],"all");
  const sort = queryChoice(params.get("tri"),["recent","name","popular"],"recent");
  const setQ = (q:string) => update({q},true);
  const setCat = (categorie:string) => update({categorie});
  const setPlatform = (plateforme:string) => update({plateforme});
  const setSort = (tri:string) => update({tri});
  const dq = useDeferredValue(q.trim().toLowerCase());
  const filtered = useMemo(() => {
    const list = items.filter((i) => (!dq || `${i.nom} ${i.description} ${i.categorieNom} ${i.plateforme}`.toLowerCase().includes(dq)) && (cat === "all" || i.categorieSlug === cat) && (platform === "all" || i.plateforme === platform));
    list.sort((a, b) => (sort === "name" ? a.nom.localeCompare(b.nom, "fr") : sort === "popular" ? b.telechargements - a.telechargements : b.misAJour.localeCompare(a.misAJour)));
    return list;
  }, [items, dq, cat, platform, sort]);
  const dirty = hasCatalogueFilters(params, SOFTWARE_DEFAULTS);
  const reset = () => update({...SOFTWARE_DEFAULTS,q:""});

  return (
    <div>
      <div className="card reveal p-4 sm:p-5" role="search" aria-label={tr("Filtrer les logiciels", "Filter software")}>
        <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr_1fr]">
          <label className="relative block">
            <span className="sr-only">{tr("Rechercher un logiciel", "Search software")}</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input type="search" maxLength={160} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Rechercher un logiciel, une catégorie, une plateforme…", "Search software, categories or platforms…")} className="field h-11 pl-10" />
          </label>
          <div className="text-xs font-medium text-muted">
            <label htmlFor={`${filterId}-platform`}>{tr("Plateforme", "Platform")}</label>
            <Select id={`${filterId}-platform`} value={platform} onChange={(e) => setPlatform(e.target.value)} className="mt-1 h-11 text-sm text-ink">
              <option value="all">{tr("Toutes les plateformes", "All platforms")}</option>
              {platforms.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </div>
          <div className="text-xs font-medium text-muted">
            <label htmlFor={`${filterId}-sort`}>{tr("Trier par", "Sort by")}</label>
            <Select id={`${filterId}-sort`} value={sort} onChange={(e) => setSort(e.target.value)} className="mt-1 h-11 text-sm text-ink">
              <option value="recent">{tr("Plus récents", "Newest")}</option>
              <option value="name">{tr("Nom", "Name")}</option>
              <option value="popular">{tr("Plus téléchargés", "Most downloaded")}</option>
            </Select>
          </div>
        </div>
      </div>
      <div className="reveal mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label={tr("Filtrer par catégorie", "Filter by category")}>
        <button type="button" aria-pressed={cat === "all"} onClick={() => setCat("all")} className={cn("inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition", cat === "all" ? "border-ink bg-ink text-canvas" : "bg-panel text-copy hover:border-line-strong")}>{tr("Tous ", "All ")}<span className="rounded-full bg-black/10 px-1.5 text-xs dark:bg-white/15">{items.length}</span></button>
        {categories.map((c) => (
          <button key={c.slug} type="button" aria-pressed={cat === c.slug} onClick={() => setCat(c.slug)} className={cn("inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition", cat === c.slug ? "border-ink bg-ink text-canvas" : "bg-panel text-copy hover:border-line-strong")}>{c.nom} <span className="rounded-full bg-black/10 px-1.5 text-xs dark:bg-white/15">{c.count}</span></button>
        ))}
      </div>
      <div className="reveal mt-8 flex items-center justify-between">
        <h2 className="h3" aria-live="polite"><strong>{filtered.length}</strong> {tr("logiciel" + (filtered.length > 1 ? "s" : ""), "software items")}</h2>
        {dirty ? <Button variant="ghost" size="sm" onClick={reset}><RotateCcw /> {tr("Réinitialiser", "Reset")}</Button> : null}
      </div>
      {filtered.length ? (
        <div className="jp-catalogue-results mt-6">
          {filtered.map((l, index) => (
            <article key={l.id} id={`logiciel-${l.id}`} className="jp-catalogue-item jp-software-item animate-fade-in scroll-mt-28">
              <div className="jp-catalogue-number" aria-hidden="true">{String(index+1).padStart(2,"0")}</div>
              <div className="jp-catalogue-content">
                <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="h3 truncate">{l.nom}</h3>{l.version ? <Badge tone="brand">v{l.version}</Badge> : null}</div>
                  <p className="mt-0.5 text-[11px] text-muted font-medium">{l.categorieNom}</p>
                </div>
              </div>
              <p className="mt-4 text-sm text-copy">{l.description || tr("Fiche en préparation.", "Listing being prepared.")}</p>
              <dl className="jp-catalogue-metadata mt-5 grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-4 text-xs text-copy">
                <div className="flex items-center gap-1.5"><MonitorSmartphone className="size-3.5 text-muted" /><dd className="truncate">{l.plateforme || tr("Multi-plateforme", "Cross-platform")}</dd></div>
                <div className="flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-muted" /><dd className="truncate">{l.licence}</dd></div>
                <div className="flex items-center gap-1.5"><HardDrive className="size-3.5 text-muted" /><dd>{formatBytes(l.taille, locale)}</dd></div>
                <div className="flex items-center gap-1.5"><Calendar className="size-3.5 text-muted" /><dd>{formatDate(l.misAJour, locale, { day: "numeric", month: "short", year: "numeric" })}</dd></div>
              </dl>
              <div className="jp-catalogue-footer mt-5 flex items-center justify-between gap-3">
                <span className="text-xs text-muted"><strong className="text-sm text-ink">{l.telechargements.toLocaleString(locale)}</strong> {tr("téléchargement" + (l.telechargements > 1 ? "s" : ""), "download" + (l.telechargements === 1 ? "" : "s"))}</span>
                {l.hasFile || l.external ? (
                  <a href={`/telecharger/${l.id}`} className="jp-catalogue-action inline-flex min-h-10 items-center gap-2 border-b border-line-strong px-1 text-[12px] font-semibold transition-colors hover:border-primary hover:text-primary" rel="nofollow">{l.external ? <ExternalLink className="size-4" /> : <ArrowDownToLine className="size-4" />}{l.external ? tr("Accéder", "Access") : tr("Télécharger", "Download")}</a>
                ) : (
                  <span className="text-xs text-muted">{tr("Bientôt disponible", "Coming soon")}</span>
                )}
              </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState className="mt-6" icon={Search} title={tr("Aucun logiciel ne correspond", "No matching software")} text={tr("Modifiez votre recherche ou réinitialisez les filtres pour afficher toute la médiathèque.", "Change your search or reset filters to see the full library.")} action={<Button onClick={reset}>{tr("Afficher tous les logiciels", "Show all software")}</Button>} />
      )}
    </div>
  );
}

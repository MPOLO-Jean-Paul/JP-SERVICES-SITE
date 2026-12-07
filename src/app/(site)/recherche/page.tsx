import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download, GraduationCap, MessagesSquare, Newspaper, Search } from "lucide-react";
import { PageHeader } from "@/components/site/page-header";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { searchSite } from "@/server/services/content";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Recherche", robots: { index: false } };

const META = { formations: { label: "Formations", Icon: GraduationCap }, logiciels: { label: "Logiciels", Icon: Download }, actualites: { label: "Actualités", Icon: Newspaper }, posts: { label: "Forum", Icon: MessagesSquare } } as const;

export default async function RecherchePage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q: value } = await searchParams;
  const q = (Array.isArray(value) ? value[0] ?? "" : value ?? "").trim().slice(0, 100);
  const results = q.length >= 2 ? await searchSite(q, 20).catch(() => null) : [];
  const sources = Object.entries(META).map(([type, source]) => ({
    ...source,
    type,
    results: results?.filter(result => result.type === type) ?? [],
  })).filter(source => source.results.length);
  return (
    <>
      <PageHeader className="jp-page-heading-compact" title="Rechercher sur JP-Services" icon={Search} text="Saisissez un mot-clé pour explorer les formations, logiciels, actualités et discussions." />
      <section className="jp-interior-section">
        <div className="shell-narrow">
          <form action="/recherche" method="get" role="search" aria-label="Recherche dans les contenus" className="jp-results-form card jp-interior-card jp-interior-tint">
            <label htmlFor="search-query" className="font-semibold text-ink">Mot-clé</label>
            <div className="jp-results-input">
              <div className="relative min-w-0">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input id="search-query" type="search" name="q" defaultValue={q} placeholder="Rechercher…" className="field h-12 pl-12" maxLength={100} minLength={2} required />
              </div>
              <button type="submit" className={buttonVariants({ size: "xl" })}>Rechercher</button>
            </div>
          </form>
          {results === null ? <Alert className="mt-6" tone="warning" title="Recherche momentanément indisponible">Réessayez dans quelques instants.</Alert> : null}
          {q.length >= 2 && results ? <>
            <p className="mt-6 text-sm text-copy [overflow-wrap:anywhere]" aria-live="polite">{results.length} résultat{results.length > 1 ? "s" : ""} pour « {q} »</p>
            {results.length === 0 ? <EmptyState className="mt-6" icon={Search} title="Aucun résultat" text="Essayez un autre terme ou parcourez le catalogue." action={<Link href="/formations" className={buttonVariants({ variant: "outline" })}>Voir les formations</Link>} /> : null}
          </> : null}
          {sources.length ? <div className="mt-6 space-y-5">
            {sources.map(({ type, label, Icon, results }) => (
              <section key={type} aria-labelledby={`results-${type}`} className="card jp-interior-card jp-results-group">
                <h2 id={`results-${type}`}><Icon aria-hidden="true" /> {label}</h2>
                <ul className="divide-y">
                  {results.map(result => (
                    <li key={result.id}>
                      <Link href={result.href}>
                        <div><span className="block font-semibold">{result.title}</span><p className="mt-1 text-sm text-copy">{result.excerpt}</p></div>
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div> : null}
        </div>
      </section>
    </>
  );
}

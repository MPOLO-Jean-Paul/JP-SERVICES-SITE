"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Command } from "cmdk";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { MaterialIcon } from "@/components/ui/material-symbol";
import { servicesHref } from "@/lib/services-url";

type Result = { type: "formations" | "logiciels" | "actualites" | "posts"; id: number; title: string; excerpt: string; href: string };
type SearchResponse = { query: string; results: Result[]; failed?: boolean };
const typeIcon = { formations: "school", logiciels: "download", actualites: "newspaper", posts: "forum" } as const;

const PAGES = [
  { href: servicesHref("search"), labelKey: "ourServices", icon: "briefcase", keywords: "service application web mobile site internet logiciel monétisation automatisation logo affiche graphisme design encadrement programmation formation informatique devis quote automation" },
  { href: "/formations", labelKey: "formations", icon: "school", keywords: "formation cours compétence apprendre programme course learn training" },
  { href: "/formations-en-ligne", labelKey: "live", icon: "videocam", keywords: "distance vidéo web en direct cours class video live" },
  { href: "/logiciels", labelKey: "software", icon: "download", keywords: "logiciel outil télécharger application numérique download tools" },
  { href: "/scolia", labelKey: "scolia", icon: "menu_book", keywords: "schoolia école gestion scolaire élèves apprenants finances school management" },
  { href: "/projets", labelKey: "projects", icon: "folder_open", keywords: "projet digital services solutions projects" },
  { href: "/forum", labelKey: "forum", icon: "forum", keywords: "entraide communauté discussion community" },
  { href: "/partenariat", labelKey: "partnership", icon: "handshake", keywords: "collaboration partenaires partners" },
  { href: "/aide", labelKey: "help", icon: "help", keywords: "assistance support problème contact" },
] as const;

const normalizeSearch = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Fenêtre de recherche (chargée seulement à la première ouverture, voir SearchPalette). */
export function SearchDialog({ open, onOpenChange: setOpen, onDismiss, apiOrigin }: {
  apiOrigin: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("search");
  const tn = useTranslations("nav");
  const tc = useTranslations("common");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const navigating = useRef(false);
  const typed = query.trim().slice(0, 100);
  const current = response?.query === typed ? response : null;
  const loading = typed.length >= 2 && !current;
  const results = current?.results ?? [];
  const error = current?.failed ?? false;

  useEffect(() => {
    if (!open || typed.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const request = await fetch(`${apiOrigin}/api/recherche?q=${encodeURIComponent(typed)}`, { signal: controller.signal, credentials: "omit" });
        if (!request.ok) throw new Error("Search unavailable");
        const data: { results?: Result[] } = await request.json();
        if (!controller.signal.aborted) setResponse({ query: typed, results: Array.isArray(data.results) ? data.results : [] });
      } catch {
        if (!controller.signal.aborted) setResponse({ query: typed, results: [], failed: true });
      }
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [typed, open, apiOrigin]);

  const go = useCallback(
    (href: string) => {
      navigating.current = true;
      setOpen(false);
      window.dispatchEvent(new Event("jp:navigation-start"));
      router.push(href);
    },
    [router, setOpen],
  );

  const pages = PAGES.map(page => ({ ...page, label: tn(page.labelKey) }));
  const normalized = normalizeSearch(typed);
  const pageMatches = typed.length < 2 ? pages : pages.filter(page => normalizeSearch(`${page.label} ${page.keywords}`).includes(normalized)).slice(0, 5);
  const grouped = results.reduce<Record<string, Result[]>>((acc, r) => ((acc[r.type] ??= []).push(r), acc), {});
  const empty = typed.length >= 2 && !loading && !error && !results.length && !pageMatches.length;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="jp-scrim fixed inset-0 z-50 bg-black/55 backdrop-blur-sm" />
        <DialogPrimitive.Content data-testid="global-search-dialog"
          className="jp-editorial-search fixed left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 overflow-hidden rounded-xl border bg-panel shadow-lg jp-window focus:outline-none"
          onCloseAutoFocus={event => {
            event.preventDefault();
            if (!navigating.current) onDismiss();
            navigating.current = false;
          }}>
          <DialogPrimitive.Title className="sr-only">{tn("searchLabel")}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">{t("hint")}</DialogPrimitive.Description>
          <Command shouldFilter={false} label={tn("searchLabel")}>
            <div className="jp-search-toolbar flex items-center gap-3 border-b px-3 sm:px-4">
              <MaterialIcon name="search" size={22} className="text-muted" />
              <Command.Input value={query} onValueChange={setQuery} maxLength={100} placeholder={t("placeholder")} className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted focus-visible:ring-0 focus-visible:ring-offset-0" autoFocus />
              {loading ? <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden /> : null}
              <DialogPrimitive.Close className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-copy hover:bg-panel-2" aria-label={tc("close")}>
                <MaterialIcon name="close" size={19} />
              </DialogPrimitive.Close>
            </div>
            {loading || error || empty ? (
              <p role="status" className="jp-search-status mx-2 mt-2 rounded-lg px-3 py-2 text-sm text-copy">
                {loading ? t("loading") : error ? t("unavailable") : t("empty")}
              </p>
            ) : null}
            <Command.List aria-busy={loading} className="overflow-y-auto p-2 scrollbar-thin">
              {(["formations", "logiciels", "actualites", "posts"] as const).map((type) =>
                grouped[type]?.length ? (
                  <Command.Group key={type} heading={t(`sections.${type}`)} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted">
                    {grouped[type]!.map((r) => {
                      const icon = typeIcon[r.type];
                      return (
                        <Command.Item key={`${r.type}-${r.id}`} value={`${r.type}-${r.id}`} onSelect={() => go(r.href)} className="flex cursor-pointer items-start gap-3 rounded-md px-3 py-2.5 text-sm data-[selected=true]:bg-panel-2">
                          <span className="icon-box mt-0.5 size-8">
                            <MaterialIcon name={icon} size={19} />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-ink">{r.title}</span>
                            <span className="block truncate text-xs text-muted">{r.excerpt}</span>
                          </span>
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                ) : null,
              )}
              {pageMatches.length > 0 ? (
                <Command.Group heading={t("sections.pages")} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted">
                  {pageMatches.map(({ href, label, icon }) => (
                    <Command.Item key={href} value={href} onSelect={() => go(href)} className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm data-[selected=true]:bg-panel-2">
                      <MaterialIcon name={icon} size={19} className="text-muted" />
                      <span className="font-medium text-ink">{label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}
              {typed.length >= 2 ? (
                <Command.Item value="__all" onSelect={() => go(`/recherche?q=${encodeURIComponent(typed)}`)} className="mt-1 flex cursor-pointer items-center justify-between rounded-md border-t px-3 py-3 text-sm font-medium text-ink data-[selected=true]:bg-panel-2">
                  {t("seeAllResults")} <MaterialIcon name="arrow_forward" size={19} />
                </Command.Item>
              ) : null}
            </Command.List>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

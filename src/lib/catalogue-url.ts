/** Only public, non-sensitive catalogue filters. Never append session or account identifiers. */
export const TRAINING_DEFAULTS = { domaine: "all", niveau: "all", tarif: "all", tri: "title" } as const;
export const SOFTWARE_DEFAULTS = { categorie: "all", plateforme: "all", tri: "recent" } as const;
export type CatalogueSource = "menu" | "home";
export function catalogueHref(path: string, source: CatalogueSource) {
  const defaults = path === "/formations" ? TRAINING_DEFAULTS : path === "/logiciels" ? SOFTWARE_DEFAULTS : null;
  if (!defaults) return path;
  return path + "?" + new URLSearchParams({source,...defaults}).toString();
}

export function queryChoice(value: string | null, allowed: readonly string[], fallback: string) {
  return value !== null && allowed.includes(value) ? value : fallback;
}

export function hasCatalogueFilters(params: Pick<URLSearchParams, "get">, defaults: Readonly<Record<string, string>>) {
  return Boolean(params.get("q")) || Object.entries(defaults).some(
    ([key, value]) => (params.get(key) ?? value) !== value,
  );
}

export function catalogueQuery(search: string, defaults: Readonly<Record<string,string>>, patch: Readonly<Record<string,string>>) {
  const params = new URLSearchParams(search);
  for (const [key,value] of Object.entries(defaults)) if (!params.has(key)) params.set(key,value);
  for (const [key,value] of Object.entries(patch)) {
    // The search term is optional; filters have explicit defaults in shared links.
    if (key === "q") {
      if (value.trim()) params.set(key,value.slice(0,160)); else params.delete(key);
    } else if (Object.hasOwn(defaults,key)) params.set(key,value);
  }
  return params.toString();
}

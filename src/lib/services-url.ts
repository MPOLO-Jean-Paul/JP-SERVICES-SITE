export const ALL_SERVICES = "tous";

type ServiceSource = "menu" | "home" | "footer" | "search" | "sommaire" | "actualites" | "a-propos" | "projets" | "logiciels" | "forum";

export function servicesHref(source: ServiceSource, service = ALL_SERVICES) {
  const params = new URLSearchParams({ source, service });
  const anchor = service === ALL_SERVICES ? "" : "#" + encodeURIComponent(service);
  return `/services?${params}${anchor}`;
}

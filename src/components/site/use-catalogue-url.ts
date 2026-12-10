"use client";
import { useSearchParams } from "next/navigation";
import { catalogueQuery } from "@/lib/catalogue-url";

/** Next's native History API integration updates search params without refetching
 * the already-loaded catalogue. Push discrete filter choices; replace typing. */
export function useCatalogueUrl(defaults: Readonly<Record<string,string>>) {
  const params = useSearchParams();
  const update = (patch: Record<string,string>, replace = false) => {
    const qs = catalogueQuery(window.location.search,defaults,patch);
    const next = window.location.pathname + (qs ? "?" + qs : "") + window.location.hash;
    const current = window.location.pathname + window.location.search + window.location.hash;
    if(next !== current) {
      if(replace) window.history.replaceState(null,"",next);
      else window.history.pushState(null,"",next);
    }
  };
  return {params,update};
}

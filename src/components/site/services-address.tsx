"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { ALL_SERVICES } from "@/lib/services-url";

export function ServicesAddress({ serviceSlugs }: { serviceSlugs: string[] }) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const url = new URL(window.location.href);
    const fragment = url.hash.slice(1);
    const service = url.searchParams.get("service") ?? "";
    const selected = serviceSlugs.includes(fragment) ? fragment
      : serviceSlugs.includes(service) ? service : ALL_SERVICES;
    const needsAnchor = !fragment && selected !== ALL_SERVICES;

    // Keep legacy bookmarks and campaign parameters when completing the address.
    if (!url.searchParams.get("source")) url.searchParams.set("source", "direct");
    if (service !== selected) url.searchParams.set("service", selected);
    if (needsAnchor) url.hash = selected;

    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
    if (needsAnchor) document.getElementById(selected)?.scrollIntoView();
  }, [searchParams, serviceSlugs]);

  return null;
}

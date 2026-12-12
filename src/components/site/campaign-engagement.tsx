"use client";
import { useEffect, useRef } from "react";
import { readConsent } from "@/components/site/cookie-consent";
import { campaignSource } from "@/lib/campaigns";

function record(id: number, event: "view" | "click") {
  if (readConsent()?.analytics !== true) return;
  const source = campaignSource(new URLSearchParams(window.location.search).get("utm_source"));
  const params = new URLSearchParams({id:String(id),event,source});
  void fetch("/api/campaigns/event?" + params, { method:"POST", keepalive:true, credentials:"same-origin" }).catch(() => {});
}

export function CampaignEngagement({ id, href, label }: {id:number;href:string|null;label:string}) {
  const viewed = useRef<number | null>(null);
  useEffect(() => {
    function view() {
      if (viewed.current === id || readConsent()?.analytics !== true || document.visibilityState !== "visible") return;
      viewed.current = id;
      record(id,"view");
    }
    view();
    document.addEventListener("visibilitychange",view);
    window.addEventListener("jp:consent-changed",view);
    return () => {
      document.removeEventListener("visibilitychange",view);
      window.removeEventListener("jp:consent-changed",view);
    };
  },[id]);
  return href ? <a href={href} onClick={() => record(id,"click")} onAuxClick={event => {if(event.button===1) record(id,"click");}} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 py-3 font-semibold text-white" rel={href.startsWith("https:") ? "noopener noreferrer sponsored" : undefined}>{label}</a> : null;
}

"use client";
import { useState } from "react";
import { Copy } from "lucide-react";
import { campaignShareUrl, type CampaignSource } from "@/lib/campaigns";
const channels: {value:CampaignSource;label:string}[]=[{value:"google",label:"Google Ads"},{value:"microsoft",label:"Microsoft Advertising"},{value:"facebook",label:"Facebook"},{value:"instagram",label:"Instagram"},{value:"linkedin",label:"LinkedIn"},{value:"newsletter",label:"Newsletter"},{value:"whatsapp",label:"WhatsApp"},{value:"telegram",label:"Telegram"}];
export function CampaignDistribution({id,origin}:{id:number;origin:string}) {
  const [source,setSource]=useState<CampaignSource>("google");
  const [feedback,setFeedback]=useState("");
  const url=campaignShareUrl(origin,id,source);
  return <div className="min-w-0 space-y-3">
    <label className="block text-sm font-medium" htmlFor="campaign-channel">Canal de diffusion</label>
    <select id="campaign-channel" className="w-full rounded-lg border bg-panel p-3 text-sm" value={source} onChange={e=>{setSource(e.target.value as CampaignSource);setFeedback("");}}>{channels.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select>
    <label className="block text-sm font-medium" htmlFor="campaign-url">Lien de destination à copier</label>
    <input id="campaign-url" readOnly value={url} onFocus={e=>e.currentTarget.select()} className="w-full min-w-0 rounded-lg border bg-panel p-3 text-sm"/>
    <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-semibold" onClick={async()=>{try{await navigator.clipboard.writeText(url);setFeedback("Lien copié.");}catch{setFeedback("Sélectionnez et copiez le lien manuellement.");}}}><Copy className="size-4" aria-hidden/> Copier le lien</button>
    <p role="status" className="text-xs text-muted">{feedback}</p>
    <p className="text-sm text-copy">Collez ce lien dans votre publication ou votre régie publicitaire. La diffusion, le ciblage et le budget se règlent dans le compte de la régie. Aucun achat automatique.</p>
  </div>;
}

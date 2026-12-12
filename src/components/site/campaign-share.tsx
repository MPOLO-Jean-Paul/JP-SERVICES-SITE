"use client";
import { useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { campaignShareUrl, type CampaignSource } from "@/lib/campaigns";
const channels: {source:CampaignSource;label:string}[] = [{source:"whatsapp",label:"WhatsApp"},{source:"telegram",label:"Telegram"},{source:"facebook",label:"Facebook"},{source:"linkedin",label:"LinkedIn"}];
export function CampaignShare({id,title,origin}:{id:number;title:string;origin:string}) {
  const [feedback,setFeedback]=useState("");
  const direct=campaignShareUrl(origin,id,"direct");
  const link=(source:CampaignSource) => {
    const url=encodeURIComponent(campaignShareUrl(origin,id,source));
    const message=encodeURIComponent(title);
    if(source==="whatsapp") return "https://wa.me/?text="+message+"%20"+url;
    if(source==="telegram") return "https://t.me/share/url?url="+url+"&text="+message;
    if(source==="facebook") return "https://www.facebook.com/sharer/sharer.php?u="+url;
    return "https://www.linkedin.com/sharing/share-offsite/?url="+url;
  };
  async function copy() {
    try { await navigator.clipboard.writeText(direct);setFeedback("Lien copié."); } catch {setFeedback("Copiez le lien dans la barre d’adresse.");}
  }
  async function share() {
    if(!navigator.share) return copy();
    try {await navigator.share({title,url:direct});} catch {}
  }
  const style="inline-flex min-h-10 items-center gap-1 rounded-lg border px-3 py-2 text-sm font-medium text-copy hover:text-primary";
  return <div className="flex min-w-0 flex-wrap items-center gap-2">{channels.map(c=><a key={c.source} href={link(c.source)} target="_blank" rel="noopener noreferrer" className={style}>{c.label}</a>)}<button type="button" onClick={copy} className={style}><Copy className="size-4" aria-hidden/> Copier</button><button type="button" onClick={share} className={style}><Share2 className="size-4" aria-hidden/> Partager</button><span role="status" className="text-xs text-muted">{feedback}</span></div>;
}

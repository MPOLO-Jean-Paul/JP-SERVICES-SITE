import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db,schema } from "@/server/db";
import { getActiveCampaign } from "@/server/services/campaigns";
import { campaignShareUrl, campaignToday } from "@/lib/campaigns";
import { socialMessage, socialResult, type SocialChannel } from "@/lib/campaign-social";
import { SITE_URL } from "@/lib/seo";

function config(channel:SocialChannel) {
  if(process.env.JP_PREVIEW_MODE==="1"||process.env.JP_SOCIAL_ENABLED!=="1"||!/^https:\/\//.test(SITE_URL))return null;
  if(channel==="facebook"){
    const page=process.env.JP_FACEBOOK_PAGE_ID?.trim()??"",token=process.env.JP_FACEBOOK_PAGE_TOKEN?.trim()??"",version=process.env.JP_FACEBOOK_GRAPH_VERSION?.trim()??"";
    if(!/^\d{1,30}$/.test(page)||!token||!/^v\d{1,2}\.\d{1,2}$/.test(version))return null;
    return {url:"https://graph.facebook.com/"+version+"/"+page+"/feed",token,chat:""};
  }
  const token=process.env.JP_TELEGRAM_BOT_TOKEN?.trim()??"",chat=process.env.JP_TELEGRAM_CHANNEL?.trim()??"";
  if(!/^\d{1,20}:[A-Za-z0-9_-]{20,}$/.test(token)||!/^(@[A-Za-z0-9_]{5,32}|-100\d{5,20})$/.test(chat))return null;
  return {url:"https://api.telegram.org/bot"+token+"/sendMessage",token:"",chat};
}
export function socialEnabled(channel:SocialChannel){return config(channel)!==null;}
export async function publishSocialCampaign(id:number,channel:SocialChannel){
  const cfg=config(channel);
  if(!cfg)return "disabled";
  const c=await getActiveCampaign(String(id));
  if(!c)return "unavailable";
  // Atomic claim, only one attempt per channel. No retry on uncertain response.
  const today=campaignToday(),t=schema.adCampaignSocial;
  const claim=await db.execute(sql`INSERT INTO ad_campaign_social (campaign_id,channel,status)
    SELECT id,${channel},'sending' FROM ad_campaigns WHERE id=${id} AND status='published'
    AND starts_on<=${today}::date AND (ends_on IS NULL OR ends_on>=${today}::date)
    ON CONFLICT (campaign_id,channel) DO NOTHING RETURNING campaign_id`);
  if(!claim.length)return "unavailable";
  let result={status:"unknown",id:""};
  try{
    const href=campaignShareUrl(SITE_URL,id,channel),message=socialMessage(c.title,c.body);
    const response=await fetch(cfg.url,{method:"POST",headers:{"Content-Type":"application/json",...(cfg.token?{Authorization:"Bearer "+cfg.token}:{})},
      body:JSON.stringify(channel==="facebook"?{message,link:href,published:true}:{chat_id:cfg.chat,text:message+"\n\n"+href}),
      cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
    const data:unknown=await response.json().catch(()=>null);
    result=socialResult(channel,response.ok,response.status,data);
  }catch{/* Never log provider URL or tokens. */}
  await db.update(t).set({status:result.status,providerId:result.id}).where(and(eq(t.campaignId,id),eq(t.channel,channel),eq(t.status,"sending")));
  return result.status;
}

import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gte, isNull, lte, or } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { campaignShareUrl, campaignToday } from "@/lib/campaigns";
import { SITE_URL } from "@/lib/seo";

export function pushConfig() {
  const appId = process.env.JP_PUSH_APP_ID?.trim() ?? "";
  const key = process.env.JP_PUSH_API_KEY?.trim() ?? "";
  const segment = process.env.JP_PUSH_OPTIN_SEGMENT?.trim() ?? "";
  const enabled = process.env.JP_PREVIEW_MODE !== "1" && process.env.JP_PUSH_ENABLED === "1" && /^[a-f0-9-]{36}$/i.test(appId) && !!key && !!segment && /^https:\/\//.test(SITE_URL);
  return {enabled, appId, key, segment};
}
export async function sendCampaignPush(id:number) {
  const cfg=pushConfig();
  if(!cfg.enabled) return "disabled";
  const c=schema.adCampaigns,today=campaignToday();
  // Claim atomically: one deliberate dispatch per campaign, no automatic retry.
  const [campaign]=await db.update(c).set({pushStatus:"sending"}).where(and(eq(c.id,id),eq(c.pushStatus,"not_sent"),eq(c.status,"published"),lte(c.startsOn,today),or(isNull(c.endsOn),gte(c.endsOn,today)))).returning();
  if(!campaign) return "unavailable";
  let status="unknown", providerId="";
  try {
    const response=await fetch("https://api.onesignal.com/notifications?c=push",{
      method:"POST",headers:{"Authorization":"Key "+cfg.key,"Content-Type":"application/json"},
      body:JSON.stringify({app_id:cfg.appId,target_channel:"push",included_segments:[cfg.segment],
        headings:{en:campaign.title.slice(0,100)},contents:{en:campaign.body.slice(0,180)},
        url:campaignShareUrl(SITE_URL,id,"push"),idempotency_key:randomUUID(),ttl:3600}),
      signal:AbortSignal.timeout(12000),cache:"no-store",redirect:"error"
    });
    if(response.ok) {
      const data=await response.json() as {id?:unknown};
      if(typeof data.id==="string" && data.id.length>0 && data.id.length<=80) {status="accepted";providerId=data.id;}
      else status="no_recipients";
    } else if(response.status>=400 && response.status<500 && response.status!==429) status="rejected";
  } catch { /* ambiguous outcome: never automatically send again */ }
  await db.update(c).set({pushStatus:status,pushProviderId:providerId}).where(and(eq(c.id,id),eq(c.pushStatus,"sending")));
  return status;
}

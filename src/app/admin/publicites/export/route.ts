import { eq, asc } from "drizzle-orm";
import { requireAdmin } from "@/server/auth/session";
import { db,schema } from "@/server/db";
import { CAMPAIGN_ID, campaignImageUrl, campaignPreviewImageUrl, campaignShareUrl, campaignState } from "@/lib/campaigns";
import { SITE_URL } from "@/lib/seo";

export const dynamic="force-dynamic";
export async function GET(req:Request) {
  await requireAdmin();
  const id=new URL(req.url).searchParams.get("id")??"";
  if(!CAMPAIGN_ID.test(id)) return new Response("Identifiant invalide",{status:400});
  const [c]=await db.select().from(schema.adCampaigns).where(eq(schema.adCampaigns.id,Number(id))).limit(1);
  if(!c)return new Response("Introuvable",{status:404});
  const metrics=await db.select().from(schema.adCampaignMetrics).where(eq(schema.adCampaignMetrics.campaignId,c.id)).orderBy(asc(schema.adCampaignMetrics.day),asc(schema.adCampaignMetrics.source));
  const links={google:campaignShareUrl(SITE_URL,c.id,"google"),facebook:campaignShareUrl(SITE_URL,c.id,"facebook"),instagram:campaignShareUrl(SITE_URL,c.id,"instagram"),microsoft:campaignShareUrl(SITE_URL,c.id,"microsoft"),linkedin:campaignShareUrl(SITE_URL,c.id,"linkedin")};
  return new Response(JSON.stringify({format:"jp-campaign-brief-v1",campaign:{id:c.id,title:c.title,body:c.body,cta:c.cta,objective:c.objective,status:c.status,startsOn:c.startsOn,endsOn:c.endsOn,budget:{amount:c.plannedBudgetCents/100,currency:c.budgetCurrency,kind:"planned_not_spent"},target:{countries:c.targetCountries.split(",").filter(Boolean),cities:c.targetCities},image:c.image?new URL(campaignState(c) === "Active" ? campaignImageUrl(c.id) : campaignPreviewImageUrl(c.id),SITE_URL).href:null},links,metrics,notes:"Internal consented counts; no external impressions, spend or sales. Brief for manual setup, not a native provider import."},null,2),{headers:{"Content-Type":"application/json; charset=utf-8","Content-Disposition":'attachment; filename="jp-campagne-'+c.id+'.json"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}

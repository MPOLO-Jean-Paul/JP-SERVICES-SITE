import "server-only";
import { and, desc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/server/db";
import { campaignToday, CAMPAIGN_ID } from "@/lib/campaigns";
const c = schema.adCampaigns;
function active() {
  const today = campaignToday();
  return and(eq(c.status, "published"), lte(c.startsOn, today), or(isNull(c.endsOn), gte(c.endsOn, today)));
}
export const listActiveCampaigns = cache(async (limit = 30) => {
  if (process.env.JP_PREVIEW_MODE === "1") return [];
  return db.select().from(c).where(active()).orderBy(desc(c.startsOn), desc(c.id)).limit(limit);
});
export const getActiveCampaign = cache(async (id: string) => {
  if (!CAMPAIGN_ID.test(id) || process.env.JP_PREVIEW_MODE === "1") return null;
  return (await db.select().from(c).where(and(active(), eq(c.id, Number(id)))).limit(1))[0] ?? null;
});

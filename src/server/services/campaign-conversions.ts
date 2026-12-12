import "server-only";
import { cookies } from "next/headers";
import { sql } from "drizzle-orm";
import { db } from "@/server/db";
import { CAMPAIGN_ID, campaignSource, campaignToday } from "@/lib/campaigns";

// Only call after a successful, persisted contact form submission.
export async function recordContactConversion(fd:FormData) {
  if (process.env.JP_PREVIEW_MODE==="1" || (await cookies()).get("jp_consent")?.value!=="all") return;
  const id=String(fd.get("jp_campaign")??"");
  if (!CAMPAIGN_ID.test(id)) return;
  const source=campaignSource(String(fd.get("utm_source")??"")),today=campaignToday();
  await db.execute(sql`INSERT INTO ad_campaign_metrics (campaign_id,day,source,conversions)
    SELECT id,${today}::date,${source},1 FROM ad_campaigns WHERE id=${Number(id)} AND status='published'
    AND starts_on<=${today}::date AND (ends_on IS NULL OR ends_on>=${today}::date)
    AND (destination='/contact' OR destination='/contact/' OR destination LIKE '/contact?%' OR destination LIKE '/contact#%')
    ON CONFLICT (campaign_id,day,source) DO UPDATE SET conversions=ad_campaign_metrics.conversions+1`);
}

import { sql } from "drizzle-orm";
import { db } from "@/server/db";
import { clientIp } from "@/server/auth/session";
import { rateLimit } from "@/server/security/rate-limit";
import { CAMPAIGN_ID, campaignSource, campaignToday } from "@/lib/campaigns";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";
const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "60" } : {}) } });
export async function POST(req: Request) {
  if (process.env.JP_PREVIEW_MODE === "1") return reply(204);
  const url = new URL(req.url);
  const origin = req.headers.get("origin");
  if (!origin || (origin !== url.origin && origin !== new URL(SITE_URL).origin) || req.headers.get("sec-fetch-site") === "cross-site") return reply(403);
  if (!/(?:^|;\s*)jp_consent=all(?:;|$)/.test(req.headers.get("cookie") ?? "")) return reply(204);
  const id = url.searchParams.get("id") ?? "";
  const event = url.searchParams.get("event");
  if (!CAMPAIGN_ID.test(id) || (event !== "view" && event !== "click")) return reply(400);
  const source = campaignSource(url.searchParams.get("source"));
  try {
    if (!await rateLimit("campaign-metrics:" + await clientIp(), 120, 60)) return reply(429);
    const today = campaignToday();
    const views = event === "view" ? 1 : 0, clicks = event === "click" ? 1 : 0;
    // Atomic insert from active campaign only. No visitor identifiers in metrics.
    await db.execute(sql`INSERT INTO ad_campaign_metrics (campaign_id, day, source, views, clicks)
      SELECT id, ${today}::date, ${source}, ${views}::integer, ${clicks}::integer
      FROM ad_campaigns WHERE id = ${Number(id)} AND status = 'published'
      AND starts_on <= ${today}::date AND (ends_on IS NULL OR ends_on >= ${today}::date)
      ON CONFLICT (campaign_id, day, source) DO UPDATE SET
      views = ad_campaign_metrics.views + EXCLUDED.views,
      clicks = ad_campaign_metrics.clicks + EXCLUDED.clicks`);
    return reply(204);
  } catch { return reply(503); }
}

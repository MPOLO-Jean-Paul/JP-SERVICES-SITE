import { eq } from "drizzle-orm";
import { CAMPAIGN_ID } from "@/lib/campaigns";
import { getCurrentUser } from "@/server/auth/session";
import { db, schema } from "@/server/db";
import { campaignImageResponse } from "@/server/services/campaign-image";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!CAMPAIGN_ID.test(id) || !(await getCurrentUser())?.isAdmin) return campaignImageResponse();
  const c = schema.adCampaigns;
  const [campaign] = await db.select({ image: c.image }).from(c).where(eq(c.id, Number(id))).limit(1);
  return campaignImageResponse(campaign?.image);
}

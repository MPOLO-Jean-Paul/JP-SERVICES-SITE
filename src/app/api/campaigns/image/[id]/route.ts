import { campaignImageResponse } from "@/server/services/campaign-image";
import { getActiveCampaign } from "@/server/services/campaigns";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const campaign = await getActiveCampaign(id);
  return campaignImageResponse(campaign?.image);
}

export const CAMPAIGN_STATUSES = ["draft", "published", "paused", "archived"] as const;
export type CampaignStatus = typeof CAMPAIGN_STATUSES[number];
export const CAMPAIGN_LABELS: Record<CampaignStatus, string> = { draft: "Brouillon", published: "Publiée", paused: "En pause", archived: "Archivée" };
export const CAMPAIGN_ID = /^[1-9][0-9]{0,14}$/;

// Calendar dates are inclusive and follow Lubumbashi (UTC+2).
export function campaignToday(now = new Date()): string {
  return new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function validCampaignDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
export function campaignHref(raw: string): string | null {
  if (!raw || raw.length > 500 || /[\s\\\u0000-\u001f\u007f]/.test(raw)) return null;
  try {
    if (raw.startsWith("/") && !raw.startsWith("//")) {
      const url = new URL(raw, "https://jp-services.org");
      return url.origin === "https://jp-services.org" && !url.pathname.startsWith("//") ? url.pathname + url.search + url.hash : null;
    }
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password && url.hostname ? url.href : null;
  } catch { return null; }
}
export function campaignState(c: { status: string; startsOn: string; endsOn: string | null }, today = campaignToday()): string {
  if (c.status !== "published") return CAMPAIGN_LABELS[c.status as CampaignStatus] ?? "Inconnue";
  if (c.startsOn > today) return "Programmée";
  if (c.endsOn && c.endsOn < today) return "Terminée";
  return "Active";
}

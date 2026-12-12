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

export const CAMPAIGN_SOURCES = ["direct", "site", "whatsapp", "telegram", "facebook", "instagram", "linkedin", "google", "microsoft", "newsletter", "push", "other"] as const;
export type CampaignSource = typeof CAMPAIGN_SOURCES[number];
export function campaignSource(raw: string | null | undefined): CampaignSource {
  const v = (raw ?? "").toLowerCase();
  return CAMPAIGN_SOURCES.find(s => s === v) ?? (v ? "other" : "direct");
}
export function campaignShareUrl(origin: string, id: number, source: CampaignSource): string {
  const url = new URL("/annonces/" + id, origin);
  url.searchParams.set("utm_source", source);
  url.searchParams.set("utm_medium", source === "google" || source === "microsoft" ? "cpc" : "campaign");
  url.searchParams.set("utm_campaign", "jp-" + id);
  return url.href;
}
export function campaignCtr(views: number, clicks: number): string {
  return views > 0 ? (100 * clicks / views).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " %" : "—";
}

export const CAMPAIGN_OBJECTIVES = ["traffic","awareness","contact"] as const;
export const CAMPAIGN_CURRENCIES = ["USD","CDF","EUR"] as const;
export function campaignBudgetCents(raw: string): number | null {
  if (!raw) return 0;
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.replace(",",".").split(".");
  return Number(whole)*100 + Number(fraction.padEnd(2,"0"));
}
export function campaignContactHref(href: string | null,id:number,source:CampaignSource): string | null {
  if (!href || !href.startsWith("/")) return href;
  const url = new URL(href,"https://jp-services.org");
  if (url.pathname !== "/contact" && url.pathname !== "/contact/") return href;
  url.searchParams.set("jp_campaign",String(id));
  url.searchParams.set("utm_source",source);
  return url.pathname + url.search + url.hash;
}

export const campaignImageUrl = (id: number) => `/api/campaigns/image/${id}`;
export const campaignPreviewImageUrl = (id: number) => `/api/admin/campaigns/image/${id}`;

import { describe, expect, it } from "vitest";
import { campaignHref, campaignState, campaignToday, validCampaignDate, campaignSource, campaignShareUrl, campaignCtr, campaignBudgetCents, campaignContactHref } from "@/lib/campaigns";
describe("campagnes publicitaires", () => {
  it("n’autorise que les chemins internes et les destinations HTTPS sûres", () => {
    expect(campaignHref("/services?ref=ad")).toBe("/services?ref=ad");
    expect(campaignHref("https://example.com/offre")).toBe("https://example.com/offre");
    for (const href of ["javascript:alert(1)", "//example.com", "/x/..//example.com", "/\\example.com", "http://example.com", "https://user:pass@example.com", "data:text/html,abc"]) expect(campaignHref(href)).toBeNull();
  });
  it("normalise les sources et produit des liens sans données personnelles", () => {
    expect(campaignSource("GOOGLE")).toBe("google");
    expect(campaignSource("unknown-user-id")).toBe("other");
    const url=new URL(campaignShareUrl("https://www.jp-services.org",42,"google"));
    expect(url.pathname).toBe("/annonces/42");
    expect(url.searchParams.get("utm_campaign")).toBe("jp-42");
    expect(url.searchParams.get("utm_medium")).toBe("cpc");
    expect(campaignCtr(0,0)).toBe("—");
    expect(campaignCtr(100,12)).toBe("12 %");
  });
  it("valide les budgets et attribue seulement les destinations contact internes",()=>{
    expect(campaignBudgetCents("12,50")).toBe(1250);
    expect(campaignBudgetCents("-1")).toBeNull();
    expect(campaignBudgetCents("1.001")).toBeNull();
    expect(campaignContactHref("/contact?sujet=Devis",42,"google")).toBe("/contact?sujet=Devis&jp_campaign=42&utm_source=google");
    expect(campaignContactHref("https://example.com/contact",42,"google")).toBe("https://example.com/contact");
  });
  it("respecte les dates inclusives et les états de publication", () => {
    expect(campaignToday(new Date("2026-12-12T22:00:00Z"))).toBe("2026-12-13");
    expect(validCampaignDate("2026-02-30")).toBe(false);
    expect(validCampaignDate("2028-02-29")).toBe(true);
    const c = {status:"published",startsOn:"2026-12-12",endsOn:"2026-12-15"};
    expect(campaignState(c,"2026-12-11")).toBe("Programmée");
    expect(campaignState(c,"2026-12-15")).toBe("Active");
    expect(campaignState(c,"2026-12-16")).toBe("Terminée");
    expect(campaignState({...c,status:"paused"},"2026-12-13")).toBe("En pause");
  });
});

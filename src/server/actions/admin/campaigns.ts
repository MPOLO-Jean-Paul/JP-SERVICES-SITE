"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/server/db";
import { storeCampaignImage, deleteCampaignImage, UploadError } from "@/server/storage";
import { paidId } from "@/lib/campaign-paid";
import { CAMPAIGN_STATUSES, campaignHref, validCampaignDate, CAMPAIGN_OBJECTIVES, CAMPAIGN_CURRENCIES, campaignBudgetCents } from "@/lib/campaigns";
import type { FormState } from "@/server/actions/contact";
import { audit, fail, fileOrNull, ok, requireAdminAction, str } from "./_helpers";

export async function saveCampaignAction(id: number | null, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdminAction();
  if (process.env.JP_PREVIEW_MODE === "1") return fail("Publication indisponible en démonstration.");
  const title = str(fd, "title", 160), body = str(fd, "body", 4000), cta = str(fd, "cta", 60);
  const destination = campaignHref(str(fd, "destination", 501));
  const status = str(fd, "status", 20), startsOn = str(fd, "starts_on", 11), endsOn = str(fd, "ends_on", 11) || null;
  if (title.length < 3 || body.length < 10 || !cta || !destination || destination.length > 500) return fail("Renseignez le titre, le texte, le bouton et un lien interne ou HTTPS valide.", fd);
  if (!CAMPAIGN_STATUSES.some(s => s === status) || !validCampaignDate(startsOn) || (endsOn && (!validCampaignDate(endsOn) || endsOn < startsOn))) return fail("Vérifiez le statut et les dates de diffusion.", fd);
  const objective = str(fd,"objective",30) || "traffic";
  const budgetCurrency = str(fd,"budget_currency",8) || "USD";
  const plannedBudgetCents = campaignBudgetCents(str(fd,"planned_budget",30));
  const targetCountries = str(fd,"target_countries",180).toUpperCase().split(",").map(v=>v.trim()).filter(Boolean);
  const targetCities = str(fd,"target_cities",300);
  if (!CAMPAIGN_OBJECTIVES.some(v=>v===objective) || !CAMPAIGN_CURRENCIES.some(v=>v===budgetCurrency) || plannedBudgetCents===null || targetCountries.some(v=>!(/^[A-Z]{2}$/).test(v))) return fail("Vérifiez le budget, l’objectif et les codes pays (CD, ZM, FR…).",fd);
  const googleCampaignId=str(fd,"google_campaign_id",31),metaCampaignId=str(fd,"meta_campaign_id",31);
  if ((googleCampaignId&&!paidId(googleCampaignId))||(metaCampaignId&&!paidId(metaCampaignId))) return fail("Les identifiants de régie doivent être numériques.",fd);
  const c = schema.adCampaigns;
  let uploaded: string | undefined;
  let savedId: number;
  try {
    const current = id === null ? null : (await db.select().from(c).where(eq(c.id, id)).limit(1))[0];
    if (id !== null && !current) return fail("Campagne introuvable.", fd);
    const file = fileOrNull(fd, "image");
    if (file) uploaded = await storeCampaignImage(file);
    const image = uploaded ?? current?.image ?? "";
    const data = { googleCampaignId, metaCampaignId, title, body, cta, destination, status, startsOn, endsOn, image, objective, budgetCurrency, plannedBudgetCents, targetCountries:[...new Set(targetCountries)].join(","), targetCities, updatedAt: new Date() };
    const [saved] = current ? await db.update(c).set(data).where(and(eq(c.id, current.id), eq(c.updatedAt, current.updatedAt))).returning({ id: c.id }) : await db.insert(c).values(data).returning({ id: c.id });
    if (!saved) {
      await deleteCampaignImage(uploaded);
      return fail("Campagne modifiée entre-temps. Rechargez la page.", fd);
    }
    savedId = saved.id;
    if (current && current.image !== image) await deleteCampaignImage(current.image);
  } catch (error) {
    if (uploaded) {
      const referenced = await db.select({ id: c.id }).from(c).where(eq(c.image, uploaded)).limit(1).catch(() => null);
      if (referenced?.length === 0) await deleteCampaignImage(uploaded);
    }
    return fail(error instanceof UploadError ? error.message : "Enregistrement impossible. Réessayez.", fd);
  }
  await audit(id === null ? "campaign.create" : "campaign.update", "campaign:" + savedId, { status });
  revalidatePath("/admin/publicites");
  revalidatePath("/annonces");
  revalidatePath("/annonces/" + savedId);
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
  return ok("Campagne enregistrée.");
}

export async function pauseCampaignAction(id: number) {
  await requireAdminAction();
  if (process.env.JP_PREVIEW_MODE === "1" || !Number.isSafeInteger(id) || id <= 0) return;
  const c = schema.adCampaigns;
  const [row] = await db.update(c).set({ status: "paused", updatedAt: new Date() }).where(and(eq(c.id,id),eq(c.status,"published"))).returning({id:c.id});
  if (row) await audit("campaign.pause","campaign:"+id);
  revalidatePath("/admin/publicites");
  revalidatePath("/annonces");
  revalidatePath("/annonces/"+id);
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}

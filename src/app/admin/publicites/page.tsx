import { publicHref } from "@/server/security/host-policy";
import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import Image from "next/image";
import { SOCIAL_CHANNELS,SOCIAL_LABELS } from "@/lib/campaign-social";
import { socialEnabled } from "@/server/services/campaign-social";
import { publishSocialAction } from "@/server/actions/admin/campaign-social";
import { pushConfig } from "@/server/services/campaign-push";
import { dispatchCampaignPush } from "@/server/actions/admin/campaign-push";
import { CampaignDistribution } from "@/components/admin/campaign-distribution";
import { SITE_URL } from "@/lib/seo";
import { mediaUrl } from "@/lib/utils";
import { AdminPage, DataTable, Panel } from "@/components/admin/ui";
import { ResourceForm } from "@/components/admin/resource-form";
import { CampaignShare } from "@/components/site/campaign-share";
import { db, schema } from "@/server/db";
import { requireAdmin } from "@/server/auth/session";
import { pauseCampaignAction, saveCampaignAction } from "@/server/actions/admin/campaigns";
import { CAMPAIGN_LABELS, CAMPAIGN_STATUSES, campaignState, campaignToday, campaignCtr, CAMPAIGN_OBJECTIVES, CAMPAIGN_CURRENCIES } from "@/lib/campaigns";
import { IMAGE_ACCEPT } from "@/lib/upload-limits";

export const metadata: Metadata = { title: "Annonces et publicités" };
export default async function CampaignAdmin({ searchParams }: { searchParams: Promise<{ edit?: string | string[]; status?: string | string[]; q?: string | string[] }> }) {
  await requireAdmin();
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] : v;
  const sp = { edit: first(raw.edit), status: first(raw.status), q: first(raw.q) };
  const m = schema.adCampaignMetrics;
  const [rows,totals] = await Promise.all([
    db.select().from(schema.adCampaigns).orderBy(desc(schema.adCampaigns.id)),
    db.select({id:m.campaignId,views:sql<number>`coalesce(sum(${m.views}),0)`.mapWith(Number),clicks:sql<number>`coalesce(sum(${m.clicks}),0)`.mapWith(Number),conversions:sql<number>`coalesce(sum(${m.conversions}),0)`.mapWith(Number)}).from(m).groupBy(m.campaignId),
  ]);
  const e = rows.find(r => String(r.id) === sp.edit);
  const stats = new Map(totals.map(t=>[t.id,t]));
  const channels = e ? await db.select({source:m.source,views:sql<number>`sum(${m.views})`.mapWith(Number),clicks:sql<number>`sum(${m.clicks})`.mapWith(Number),conversions:sql<number>`sum(${m.conversions})`.mapWith(Number)}).from(m).where(eq(m.campaignId,e.id)).groupBy(m.source) : [];
  const social = e ? await db.select().from(schema.adCampaignSocial).where(eq(schema.adCampaignSocial.campaignId,e.id)) : [];
  const q = (sp.q ?? "").slice(0,160).toLocaleLowerCase("fr");
  const visible = rows.filter(r=>(!sp.status || r.status===sp.status) && (!q || r.title.toLocaleLowerCase("fr").includes(q)));
  const views = totals.reduce((sum,t)=>sum+t.views,0), clicks=totals.reduce((sum,t)=>sum+t.clicks,0), conversions=totals.reduce((sum,t)=>sum+t.conversions,0);
  return <AdminPage title="Annonces et publicités" text="Créez, programmez, mettez en pause et partagez vos campagnes. La diffusion externe payante n’est pas activée." actions={<Link className="text-sm font-semibold text-primary" href={publicHref("/annonces")}>Voir les annonces publiques</Link>}>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
      {[[rows.length, "Campagnes"], [rows.filter(r => campaignState(r) === "Active").length, "Actives"], [rows.filter(r => campaignState(r) === "Programmée").length, "Programmées"], [views, "Vues mesurées"], [clicks, "Clics CTA"], [conversions,"Demandes reçues"]].map(([n, label]) => <div key={label} className="jp-admin-stat"><p className="jp-admin-stat-value">{n}</p><p className="text-sm text-copy">{label}</p></div>)}
    </div>
    <p className="text-xs text-muted">Mesure interne avec consentement uniquement. Les vues de fiches et clics sur le bouton ne représentent ni une audience unique, ni les impressions externes. Taux clics/vues : {campaignCtr(views,clicks)}. Conversions : formulaires de contact enregistrés avec attribution consentie, pas des ventes.</p>
    <div className="grid gap-6 xl:grid-cols-[1fr_1.25fr]">
      <Panel title={e ? "Modifier la campagne" : "Nouvelle campagne"} actions={e ? <Link href="/admin/publicites" className="text-sm text-primary">Nouvelle campagne</Link> : null}>
        <ResourceForm key={e?.id ?? "new"} action={saveCampaignAction.bind(null, e?.id ?? null)} resetOnSuccess={!e} fields={[
          { name:"title", label:"Titre", required:true, value:e?.title },
          { name:"body", label:"Message publicitaire", type:"textarea", rows:5, required:true, value:e?.body },
          { name:"image", label:"Visuel", type:"file", accept:IMAGE_ACCEPT, hint:"Facultatif. Les fichiers téléversés sont des médias publics ; ne joignez aucun document confidentiel." },
          { name:"destination", label:"Lien de destination", required:true, value:e?.destination, placeholder:"/services ou https://…" },
          { name:"cta", label:"Texte du bouton", required:true, value:e?.cta ?? "En savoir plus" },
          { name:"objective", label:"Objectif", type:"select", value:e?.objective??"traffic", options:CAMPAIGN_OBJECTIVES.map(value=>({value,label:value==="traffic"?"Trafic":value==="awareness"?"Notoriété":"Demandes de contact"})) },
          { name:"planned_budget", label:"Budget total prévu", value:e ? (e.plannedBudgetCents/100).toFixed(2) : "0", half:true, hint:"Planification uniquement : aucun débit." },
          { name:"budget_currency", label:"Devise", type:"select", half:true, value:e?.budgetCurrency??"USD", options:CAMPAIGN_CURRENCIES.map(value=>({value,label:value})) },
          { name:"target_countries", label:"Pays visés (codes ISO)", value:e?.targetCountries, placeholder:"CD, ZM", hint:"Ciblage à reporter dans la régie, pas une restriction des pages publiques." },
          { name:"target_cities", label:"Villes et régions visées", value:e?.targetCities, placeholder:"Lubumbashi, Kinshasa" },
          { name:"google_campaign_id", label:"Identifiant campagne Google Ads", value:e?.googleCampaignId, hint:"Facultatif : rattachement à une campagne existante, sans modification de la régie." },
          { name:"meta_campaign_id", label:"Identifiant campagne Meta Ads", value:e?.metaCampaignId, hint:"Facultatif : rattachement à une campagne existante." },
          { name:"starts_on", label:"Début (heure de Lubumbashi)", type:"date", required:true, half:true, value:e?.startsOn ?? campaignToday() },
          { name:"ends_on", label:"Fin incluse", type:"date", half:true, value:e?.endsOn },
          { name:"status", label:"Statut", type:"select", required:true, value:e?.status ?? "draft", options:CAMPAIGN_STATUSES.map(value=>({value,label:CAMPAIGN_LABELS[value]})) },
        ]} />
      </Panel>
      <Panel title="Campagnes" text="Une campagne active dispose d’une page publique partageable sur WhatsApp, Telegram et les autres applications compatibles.">
        <form className="mb-4 flex flex-wrap items-end gap-3" action="/admin/publicites" method="get">
          <label className="min-w-0 flex-1 text-sm">Rechercher<input name="q" defaultValue={sp.q ?? ""} className="mt-1 w-full rounded-lg border bg-panel p-2"/></label>
          <label className="text-sm">Statut<select name="status" defaultValue={sp.status ?? ""} className="mt-1 block rounded-lg border bg-panel p-2"><option value="">Tous</option>{CAMPAIGN_STATUSES.map(value=><option key={value} value={value}>{CAMPAIGN_LABELS[value]}</option>)}</select></label>
          <button type="submit" className="rounded-lg border px-3 py-2 text-sm font-semibold">Filtrer</button>
        </form>
        <DataTable head={["Campagne","Diffusion","Vues / clics","Actions"]} empty="Aucune campagne créée.">
          {visible.map(r => <tr key={r.id}><td><p className="font-medium break-words">{r.title}</p><p className="text-xs text-muted">{campaignState(r)}</p></td><td className="text-xs">{r.startsOn} – {r.endsOn ?? "Sans fin"}</td><td className="text-xs whitespace-nowrap">{stats.get(r.id)?.views ?? 0} / {stats.get(r.id)?.clicks ?? 0}</td><td><div className="flex flex-wrap gap-2"><Link href={"/admin/publicites?edit="+r.id} className="text-sm font-semibold text-primary">Modifier</Link>{campaignState(r)==="Active" ? <Link href={publicHref("/annonces/"+r.id)} className="text-sm text-primary">Voir</Link> : null}{r.status==="published" && campaignState(r)!=="Terminée" ? <form action={pauseCampaignAction.bind(null,r.id)}><button type="submit" className="text-sm font-semibold text-primary">Pause</button></form> : null}</div></td></tr>)}
        </DataTable>
      </Panel>
    </div>
    {e && <div className="grid gap-5 xl:grid-cols-2">
      <Panel title="Aperçu du dernier enregistrement" text="Cet aperçu est réservé à l’administration. Le lien de destination est désactivé ici.">
        <article className="card overflow-hidden">{e.image && <Image src={mediaUrl(e.image)} alt="" width={800} height={450} className="aspect-video w-full object-contain" sizes="(min-width: 1024px) 50vw, 100vw"/>}<div className="space-y-3 p-5"><p className="text-xs text-muted">Publicité · JP Services</p><h2 className="h3 break-words">{e.title}</h2><p className="whitespace-pre-wrap break-words text-copy">{e.body}</p><span className="inline-flex rounded-lg bg-primary px-4 py-2 text-white">{e.cta}</span></div></article>
      </Panel>
      <Panel title="Diffusion et résultats" text="Les liens attribuent les visites consenties à un canal déclaré, sans suivi intersite.">
        <Link href={"/admin/publicites/rapports?id="+e.id} className="mb-3 mr-2 inline-flex rounded-lg border px-3 py-2 text-sm font-semibold">Rapport des régies payantes</Link>
        <a href={"/admin/publicites/export?id="+e.id} download className="mb-3 inline-flex rounded-lg border px-3 py-2 text-sm font-semibold">Exporter le dossier de campagne (JSON)</a>
        <p className="mb-4 text-sm text-copy">Budget prévu : {(e.plannedBudgetCents/100).toLocaleString("fr-FR")} {e.budgetCurrency} · Pays : {e.targetCountries||"Tous"} · Zones : {e.targetCities||"Toutes"}</p>
        {campaignState(e)==="Active" ? <div className="space-y-4"><CampaignShare id={e.id} title={e.title} origin={SITE_URL}/><CampaignDistribution id={e.id} origin={SITE_URL}/></div> : <p className="text-sm text-copy">La campagne doit être active pour être partagée.</p>}
        <div className="mt-5 space-y-3 border-t pt-4"><h3 className="font-semibold">Notifications Web Push</h3><p className="text-sm text-copy">État fournisseur : {e.pushStatus}. Envoi unique, réservé aux abonnés volontaires. Une pause de campagne ne retire pas les notifications déjà livrées.</p>{pushConfig().enabled && campaignState(e)==="Active" && e.pushStatus==="not_sent" ? <ResourceForm action={dispatchCampaignPush.bind(null,e.id)} submitLabel="Envoyer la notification" fields={[{name:"confirm_push",type:"checkbox",label:"Je confirme l’envoi aux abonnés publicitaires volontaires."}]}/> : <p className="text-xs text-muted">Envoi indisponible : configuration requise, campagne inactive ou tentative déjà enregistrée.</p>}</div>
        <div className="mt-5 space-y-4 border-t pt-4"><h3 className="font-semibold">Publication sur les réseaux sociaux</h3><p className="text-sm text-copy">Publication organique sur les comptes officiels configurés. Aucun achat publicitaire. Les publications déjà envoyées doivent être retirées depuis le réseau concerné.</p>{SOCIAL_CHANNELS.map(channel=>{const sent=social.find(r=>r.channel===channel);return <div key={channel} className="rounded-lg border p-3"><h4 className="font-medium">{SOCIAL_LABELS[channel]}</h4><p className="my-2 text-xs text-muted">{sent ? "État : "+sent.status+(sent.providerId?" · Référence : "+sent.providerId:"") : socialEnabled(channel)?"Canal configuré":"Configuration nécessaire"}</p>{!sent&&socialEnabled(channel)&&campaignState(e)==="Active"?<ResourceForm action={publishSocialAction.bind(null,e.id,channel)} submitLabel={"Publier sur "+SOCIAL_LABELS[channel]} fields={[{name:"confirm_"+channel,type:"checkbox",label:"Je confirme la publication sur ce canal officiel."}]}/>:null}</div>;})}</div>
        <div className="mt-5"><DataTable head={["Canal","Vues","Clics","Demandes","Clics / vues"]} empty="Aucun événement mesuré.">{channels.map(c=><tr key={c.source}><td>{c.source}</td><td>{c.views}</td><td>{c.clicks}</td><td>{c.conversions}</td><td>{campaignCtr(c.views,c.clicks)}</td></tr>)}</DataTable></div>
      </Panel>
    </div>}
  </AdminPage>;
}

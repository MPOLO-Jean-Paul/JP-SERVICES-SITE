import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/auth/session";
import { db,schema } from "@/server/db";
import { AdminPage, Panel } from "@/components/admin/ui";
import { CAMPAIGN_ID, campaignCtr } from "@/lib/campaigns";
import { paidPeriod, paidDates, paidCostPerClick, type PaidResult } from "@/lib/campaign-paid";
import { googleReport,metaReport,paidAvailability } from "@/server/services/campaign-paid";
import { rateLimit } from "@/server/security/rate-limit";
export const dynamic="force-dynamic";
export const metadata={title:"Rapports des régies"};
const fmt=(n:number)=>n.toLocaleString("fr-FR",{maximumFractionDigits:2});
function Result({label,result}:{label:string;result:PaidResult}){
  if(result.state!=="ok"){
    const messages={disabled:"Configuration nécessaire.",unlinked:"Identifiant de campagne non renseigné.",empty:"Aucune donnée retournée pour cette période.",error:"Rapport indisponible. Vérifiez les permissions, la version API et la configuration."};
    return <Panel title={label}><p className="text-sm text-copy">{messages[result.state]}</p></Panel>;
  }
  const m=result.metrics,cpc=paidCostPerClick(m);
  return <Panel title={label} text={m.start+" au "+m.end+" · devise de la régie : "+m.currency}><dl className="grid gap-3 sm:grid-cols-2">{[["Dépenses",fmt(m.spend)+" "+m.currency],["Impressions",fmt(m.impressions)],["Clics",fmt(m.clicks)],["CTR régie",campaignCtr(m.impressions,m.clicks)],["Coût moyen par clic",cpc===null?"—":fmt(cpc)+" "+m.currency]].map(([k,v])=><div key={k} className="rounded-lg border p-3"><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{v}</dd></div>)}</dl></Panel>;
}
export default async function Reports({searchParams}:{searchParams:Promise<{id?:string;period?:string;load?:string}>}){
  const user=await requireAdmin();
  const sp=await searchParams,id=typeof sp.id==="string"?sp.id:"";
  if(!CAMPAIGN_ID.test(id))notFound();
  const [c]=await db.select().from(schema.adCampaigns).where(eq(schema.adCampaigns.id,Number(id))).limit(1);
  if(!c)notFound();
  const period=paidPeriod(typeof sp.period==="string"?sp.period:undefined),dates=paidDates(period),available=paidAvailability();
  const requested=sp.load==="1";
  const allowed=requested&&(available.google||available.meta)&&await rateLimit("paid-report:"+user.id,12,60);
  const results=allowed?await Promise.all([googleReport(c.googleCampaignId,period),metaReport(c.metaCampaignId,period)]):null;
  return <AdminPage title="Rapport des régies payantes" text={c.title} actions={<Link href={"/admin/publicites?edit="+c.id} className="text-sm font-semibold text-primary">Retour à la campagne</Link>}>
    <Panel title="Période et connexions" text="Rapports en lecture seule. Aucun achat ni changement de budget effectué par cette page.">
      <p className="mb-3 text-sm text-copy">Budget prévu : {fmt(c.plannedBudgetCents/100)} {c.budgetCurrency}. Google Ads : {available.google?"configuré":"non configuré"} · Meta Ads : {available.meta?"configuré":"non configuré"}.</p>
      <form method="get" action="/admin/publicites/rapports" className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={id}/><input type="hidden" name="load" value="1"/><label className="text-sm font-medium">Période<select name="period" defaultValue={period} className="mt-1 block rounded-lg border bg-panel p-2"><option value="7">7 jours</option><option value="30">30 jours</option><option value="90">90 jours</option></select></label><button type="submit" className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-white">Actualiser les rapports</button></form>
      <p className="mt-3 text-xs text-muted">Dates closes UTC : {dates.start} au {dates.end}. Les régies agrègent les journées selon leurs propres fuseaux horaires. Les clics Meta et Google n’ont pas nécessairement la même définition.</p>
    </Panel>
    {results?<div className="grid gap-4 xl:grid-cols-2"><Result label="Google Ads" result={results[0]}/><Result label="Meta Ads" result={results[1]}/></div>:<Panel title="Résultats"><p className="text-sm text-copy">{requested?(!available.google&&!available.meta?"Aucune régie configurée. Aucun appel externe effectué.":"Actualisation limitée ou indisponible. Réessayez plus tard.") :"Choisissez une période et actualisez pour consulter les données."}</p></Panel>}
    <p className="text-xs text-muted">Aucune somme entre devises différentes, aucune extrapolation des dépenses et aucune assimilation des conversions internes aux conversions des régies. La pause interne ne suspend pas les annonces payantes externes.</p>
  </AdminPage>;
}

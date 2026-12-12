import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { AdminPage, DataTable, Panel } from "@/components/admin/ui";
import { ResourceForm } from "@/components/admin/resource-form";
import { ShareButtons } from "@/components/site/share-buttons";
import { db, schema } from "@/server/db";
import { requireAdmin } from "@/server/auth/session";
import { saveCampaignAction } from "@/server/actions/admin/campaigns";
import { CAMPAIGN_LABELS, CAMPAIGN_STATUSES, campaignState, campaignToday } from "@/lib/campaigns";
import { IMAGE_ACCEPT } from "@/lib/upload-limits";

export const metadata: Metadata = { title: "Annonces et publicités" };
export default async function CampaignAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const rows = await db.select().from(schema.adCampaigns).orderBy(desc(schema.adCampaigns.id));
  const e = rows.find(r => String(r.id) === sp.edit);
  return <AdminPage title="Annonces et publicités" text="Créez, programmez, mettez en pause et partagez vos campagnes. La diffusion externe payante n’est pas activée." actions={<Link className="text-sm font-semibold text-primary" href="/annonces">Voir les annonces publiques</Link>}>
    <div className="grid gap-4 sm:grid-cols-3">
      {[[rows.length, "Campagnes"], [rows.filter(r => campaignState(r) === "Active").length, "Actives"], [rows.filter(r => campaignState(r) === "Programmée").length, "Programmées"]].map(([n, label]) => <div key={label} className="jp-admin-stat"><p className="jp-admin-stat-value">{n}</p><p className="text-sm text-copy">{label}</p></div>)}
    </div>
    <div className="grid gap-6 xl:grid-cols-[1fr_1.25fr]">
      <Panel title={e ? "Modifier la campagne" : "Nouvelle campagne"} actions={e ? <Link href="/admin/publicites" className="text-sm text-primary">Nouvelle campagne</Link> : null}>
        <ResourceForm key={e?.id ?? "new"} action={saveCampaignAction.bind(null, e?.id ?? null)} resetOnSuccess={!e} fields={[
          { name:"title", label:"Titre", required:true, value:e?.title },
          { name:"body", label:"Message publicitaire", type:"textarea", rows:5, required:true, value:e?.body },
          { name:"image", label:"Visuel", type:"file", accept:IMAGE_ACCEPT, hint:"Facultatif. Les fichiers téléversés sont des médias publics ; ne joignez aucun document confidentiel." },
          { name:"destination", label:"Lien de destination", required:true, value:e?.destination, placeholder:"/services ou https://…" },
          { name:"cta", label:"Texte du bouton", required:true, value:e?.cta ?? "En savoir plus" },
          { name:"starts_on", label:"Début (heure de Lubumbashi)", type:"date", required:true, half:true, value:e?.startsOn ?? campaignToday() },
          { name:"ends_on", label:"Fin incluse", type:"date", half:true, value:e?.endsOn },
          { name:"status", label:"Statut", type:"select", required:true, value:e?.status ?? "draft", options:CAMPAIGN_STATUSES.map(value=>({value,label:CAMPAIGN_LABELS[value]})) },
        ]} />
      </Panel>
      <Panel title="Campagnes" text="Une campagne active dispose d’une page publique partageable sur WhatsApp, Telegram et les autres applications compatibles.">
        <DataTable head={["Campagne","Diffusion","Actions"]} empty="Aucune campagne créée.">
          {rows.map(r => <tr key={r.id}><td><p className="font-medium break-words">{r.title}</p><p className="text-xs text-muted">{campaignState(r)}</p></td><td className="text-xs">{r.startsOn} – {r.endsOn ?? "Sans fin"}</td><td><div className="flex flex-wrap gap-2"><Link href={"/admin/publicites?edit="+r.id} className="text-sm font-semibold text-primary">Modifier</Link>{campaignState(r)==="Active" ? <><Link href={"/annonces/"+r.id} className="text-sm text-primary">Voir</Link><ShareButtons title={r.title} path={"/annonces/"+r.id}/></> : null}</div></td></tr>)}
        </DataTable>
      </Panel>
    </div>
  </AdminPage>;
}

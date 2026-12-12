import { campaignImageUrl } from "@/lib/campaigns";
import { CampaignPush } from "@/components/site/campaign-push";
import { pushConfig } from "@/server/services/campaign-push";
import Link from "next/link";
import Image from "next/image";
import { PageHeader } from "@/components/site/page-header";
import { listActiveCampaigns } from "@/server/services/campaigns";
import { pageMetadata } from "@/lib/seo";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata({title:"Annonces et offres",path:"/annonces",description:"Découvrez les offres et annonces publiques de JP Services."});
export default async function CampaignsPage() {
  const rows = await listActiveCampaigns();
  const push=pushConfig();
  return <><PageHeader title="Annonces et offres"/><section className="shell py-10">{push.enabled && <CampaignPush appId={push.appId}/>}<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
    {rows.map(c=><article key={c.id} className="card min-w-0 overflow-hidden">{c.image && <Image unoptimized src={campaignImageUrl(c.id)} alt="" width={800} height={450} className="aspect-video w-full object-cover" sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"/>}<div className="p-5"><p className="text-xs text-muted">Publicité · JP Services</p><h2 className="h3 mt-2 break-words">{c.title}</h2><p className="mt-2 line-clamp-3 text-copy break-words">{c.body}</p><Link href={"/annonces/"+c.id+"?utm_source=site"} className="mt-4 inline-block font-semibold text-primary">Découvrir l’annonce</Link></div></article>)}
    </div>{rows.length===0 && <p className="text-copy">Aucune annonce active actuellement.</p>}</section></>;
}

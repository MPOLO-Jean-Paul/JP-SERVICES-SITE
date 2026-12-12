import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/site/page-header";
import { CampaignShare } from "@/components/site/campaign-share";
import { CampaignEngagement } from "@/components/site/campaign-engagement";
import { SITE_URL } from "@/lib/seo";
import { getActiveCampaign } from "@/server/services/campaigns";
import { campaignHref, campaignContactHref, campaignSource } from "@/lib/campaigns";
import { pageMetadata } from "@/lib/seo";
import { mediaUrl } from "@/lib/utils";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{utm_source?: string | string[]}> };
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const c = await getActiveCampaign((await params).id);
  if (!c) return {title:"Annonce indisponible",robots:{index:false,follow:false}};
  return pageMetadata({title:c.title,path:"/annonces/"+c.id,description:c.body.slice(0,160),image:c.image ? mediaUrl(c.image) : undefined});
}
export default async function CampaignPage({params,searchParams}: Props) {
  const c = await getActiveCampaign((await params).id);
  if (!c) notFound();
  const rawSource=(await searchParams).utm_source;
  const href = campaignContactHref(campaignHref(c.destination),c.id,campaignSource(typeof rawSource==="string"?rawSource:null));
  return <article><PageHeader title={c.title} crumbs={[{href:"/annonces",label:"Annonces"},{label:"Publicité"}]}/><div className="shell-narrow space-y-5 py-10">
    <p className="text-xs font-medium text-muted">Publicité · JP Services</p>
    {c.image && <Image src={mediaUrl(c.image)} alt="" width={1200} height={675} className="w-full rounded-xl object-contain" sizes="(min-width: 768px) 768px, 100vw"/>}
    <p className="whitespace-pre-wrap break-words text-copy leading-relaxed">{c.body}</p>
    <CampaignEngagement id={c.id} href={href} label={c.cta}/>
    <div className="flex flex-wrap items-center gap-3 border-t pt-4"><span className="text-sm font-medium">Partager cette annonce</span><CampaignShare id={c.id} title={c.title} origin={SITE_URL}/></div>
  </div></article>;
}

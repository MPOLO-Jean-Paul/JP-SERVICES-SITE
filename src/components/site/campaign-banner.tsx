import Link from "next/link";
import { listActiveCampaigns } from "@/server/services/campaigns";
export async function CampaignBanner() {
  const rows = await listActiveCampaigns(1).catch(() => []);
  const c = rows[0];
  if (!c) return null;
  return <aside aria-label="Annonce publicitaire" className="border-b bg-surface">
    <div className="shell flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
      <div className="min-w-0"><span className="text-xs font-medium text-muted">Publicité · JP Services</span><p className="font-semibold break-words">{c.title}</p></div>
      <div className="flex flex-wrap gap-4"><Link href={"/annonces/"+c.id+"?utm_source=site"} className="font-semibold text-primary underline underline-offset-4">Découvrir</Link><Link href="/annonces" className="text-copy">Toutes les annonces</Link></div>
    </div>
  </aside>;
}

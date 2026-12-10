import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, UserRound } from "lucide-react";
import { PageHeader } from "@/components/site/page-header";
import { Badge } from "@/components/ui/badge";
import { getProject } from "@/server/services/content";
import { getCurrentUser } from "@/server/auth/session";
import { excerpt, formatDate } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const row = await getProject(Number((await params).id)).catch(() => null);
  return row && ["valide", "approuve"].includes(row.projet.statut) ? pageMetadata({ title: row.projet.titre, description: excerpt(row.projet.description, 160), path: `/projets/${row.projet.id}` }) : { title: "Projet non public", robots: { index: false, follow: false } };
}

export default async function ProjetPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const row = await getProject(id);
  if (!row) notFound();
  const user = await getCurrentUser();
  const isValidated = ["valide", "approuve"].includes(row.projet.statut);
  if (!isValidated && row.projet.auteurId !== user?.id && !user?.isAdmin) notFound();
  const p = row.projet;
  return (
    <article>
      <PageHeader detail title={p.titre} crumbs={[{ href: "/projets", label: "Projets" }, { label: "Fiche projet" }]}
        badges={<Badge tone={isValidated ? "success" : "warning"}>{isValidated ? "Projet validé" : "En cours d’analyse"}</Badge>}
        meta={<div className="flex flex-wrap gap-x-6 gap-y-2">
          <span className="inline-flex items-center gap-2"><UserRound className="size-4 shrink-0" aria-hidden="true" /> {`${row.auteurPrenom} ${row.auteurNom}`.trim() || "Membre JP-Services"}</span>
          <time dateTime={p.dateSoumission.toISOString()} className="inline-flex items-center gap-2"><CalendarDays className="size-4 shrink-0" aria-hidden="true" /> {formatDate(p.dateSoumission)}</time>
        </div>} />
      <div className="shell-narrow jp-reading-body">
        <h2 className="h3">Description du projet</h2>
        <div className="prose-jp jp-reading-text mt-4 whitespace-pre-line">{p.description}</div>
      </div>
    </article>
  );
}

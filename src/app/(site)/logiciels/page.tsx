import { Suspense } from "react";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import Link from "next/link";
import { ArrowDown, BadgeCheck, Download, FileSearch, RefreshCcw } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { SoftwareCatalog, type CategoryChip, type SoftwareItem } from "@/components/logiciels/software-catalog";
import { listLogicielCategories, listLogiciels } from "@/server/services/content";
import { getSetting } from "@/server/services/settings";
import { pageMetadata } from "@/lib/seo";
import { ScoliaReleases } from "@/components/logiciels/scolia-releases";
import { CtaBand } from "@/components/site/cta-band";
import { servicesHref } from "@/lib/services-url";
import { mediaUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({ title: "Logiciels à télécharger", description: "Médiathèque JP-Services : logiciels et outils vérifiés (bureautique, développement, design, sécurité, gestion scolaire) avec version, plateforme et licence.", path: "/logiciels" });

export default async function LogicielsPage() {
  const locale = await getLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const [rows, categories, intro] = await Promise.all([listLogiciels().catch(() => []), listLogicielCategories().catch(() => []), getSetting("logiciels_intro", "Téléchargez les logiciels et outils recommandés par JP-Services.")]);
  const scolia = rows.find(({ logiciel }) => /scolia/i.test(logiciel.nom) && logiciel.image.trim())?.logiciel;
  const scoliaImage = mediaUrl(scolia?.image, "");
  const scoliaIcon = scolia && scoliaImage.startsWith("/uploads/logiciels/")
    ? `/logiciels/icone/${scolia.id}`
    : scoliaImage;
  // The official release directory replaces stale SCOLIA database listings without changing them.
  const items: SoftwareItem[] = rows.filter(({ logiciel }) => !/scolia/i.test(logiciel.nom)).map(({ logiciel: l, categorie: c }) => ({ id: l.id, nom: l.nom, description: l.description ?? "", version: l.version, taille: Number(l.tailleOctets), plateforme: l.plateforme, licence: l.licence, image: l.image, telechargements: l.telechargements, misAJour: l.misAJour.toISOString(), categorieSlug: c?.slug ?? "autre", categorieNom: c?.nom ?? "Sans catégorie", external: !l.fichier && Boolean(l.lienExterne), hasFile: Boolean(l.fichier) }));
  const used = new Map<string, CategoryChip>();
  for (const it of items) { const c = used.get(it.categorieSlug) ?? { slug: it.categorieSlug, nom: it.categorieNom, count: 0 }; c.count++; used.set(it.categorieSlug, c); }
  const chips = categories.map((c) => used.get(c.slug)).filter((c): c is CategoryChip => Boolean(c));
  const platforms = Array.from(new Set(items.map((i) => i.plateforme).filter(Boolean))).sort((a, b) => a.localeCompare(b, locale));
  const total = items.reduce((s, i) => s + i.telechargements, 0);
  return (
    <>
      <PageHero
        illustration="/illustrations/service-logiciels.svg"
        tone="mint"
        asideOnMobile
        eyebrow={tr("Médiathèque JP-Services", "JP-Services software library")}
        title={tr("Les bons outils, au bon endroit.", "The right tools, in the right place.")}
        text={locale === "en" ? "Download software and tools recommended by JP-Services." : intro}
        actions={
          <>
            <a href="#catalogue-logiciels" className={buttonVariants({ variant: "dark", size: "lg" })}>{tr("Parcourir les logiciels", "Browse software")} <ArrowDown /></a>
            <Link href="/scolia" className={buttonVariants({ variant: "outline", size: "lg" })}>{tr("Découvrir SCOLIA Pro", "Explore SCOLIA Pro")}</Link>
          </>
        }
        aside={<div className="jp-directory-guide" aria-label={tr("Choisir un logiciel", "Choose software")}><span>{tr("Le répertoire", "The directory")}</span><p>{tr("Avant une installation, consultez la plateforme, la version et les conditions d’utilisation.", "Before installing, check the platform, version and terms of use.")}</p>{[tr("Identifier votre besoin", "Identify your need"),tr("Vérifier la fiche du logiciel", "Check the software listing"),tr("Accéder à la ressource", "Access the resource")].map((item,i)=><div key={item} className="jp-directory-guide-row"><small>{String(i+1).padStart(2,"0")}</small><strong>{item}</strong></div>)}</div>}
      >
        {items.length ? <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
          {[[items.length, tr("logiciels", "software")], [chips.length, tr("catégories", "categories")], [total, tr("téléchargements", "downloads")]].map(([n, l]) => (
            <div key={l as string}><dd className="font-display text-3xl font-semibold tracking-tight">{(n as number).toLocaleString(locale)}</dd><dt className="text-[11px] text-muted font-medium">{l as string}</dt></div>
          ))}
        </dl> : null}
      </PageHero>
      <ScoliaReleases locale={locale} iconSrc={scoliaIcon} />
      <section className="section">
        <div id="catalogue-logiciels" className="shell">
          {items.length ? (
            <Suspense fallback={null}><SoftwareCatalog items={items} categories={chips} platforms={platforms} /></Suspense>
          ) : (
            <EmptyState icon={Download} title={tr("La médiathèque est en préparation", "The software library is being prepared")} text={tr("Aucun logiciel supplémentaire n’est publié. Les versions de SCOLIA Pro sont disponibles plus haut.", "No additional software is published. SCOLIA Pro releases are listed above.")} action={<Link href="/contact" className={buttonVariants({ variant: "dark" })}>{tr("Suggérer un logiciel", "Suggest software")}</Link>} />
          )}
        </div>
      </section>
      <section className="section border-t bg-canvas-soft">
        <div className="shell">
          <SectionHeading kicker={tr("Télécharger en confiance", "Download with confidence")} title={tr("Des fichiers vérifiés et des informations claires.", "Verified files and clear information.")} text={tr("Vérifiez les détails indiqués sur chaque fiche et privilégiez les sources fiables lors de l’installation.", "Check the details on each listing and favour reliable sources when installing.")} />
          <div className="jp-directory-steps mt-12">
            {[{ Icon: BadgeCheck, t: tr("Fiches documentées", "Documented listings"), d: tr("Consultez les informations disponibles avant de télécharger ou d’installer.", "Review available information before downloading or installing.") }, { Icon: FileSearch, t: tr("Fiches détaillées", "Detailed listings"), d: tr("Version, taille, plateforme et licence sont indiquées pour choisir en toute connaissance de cause.", "Version, size, platform and licence help you make an informed choice.") }, { Icon: RefreshCcw, t: tr("Versions à vérifier", "Check versions"), d: tr("La disponibilité et les versions évoluent : vérifiez les informations de l’éditeur avant utilisation.", "Availability and versions change: check the publisher's information before use.") }].map(({ Icon, t, d }) => (
              <article key={t} className="jp-directory-step"><Icon className="size-5" /><h3 className="h3 mt-6">{t}</h3><p className="mt-2 text-copy">{d}</p></article>
            ))}
          </div>
        </div>
      </section>
      <CtaBand title={tr("Besoin d’un logiciel sur mesure ?", "Need custom software?")} text={tr("Nous concevons des logiciels de gestion pour tous les domaines, à l’image de SCOLIA Pro pour les écoles.", "We develop management software for different fields, including SCOLIA Pro for schools.")} href={servicesHref("logiciels", "logiciels-professionnels")} label={tr("Découvrir le service", "Explore the service")} secondary={{ href: "/scolia", label: "SCOLIA Pro" }} />
    </>
  );
}

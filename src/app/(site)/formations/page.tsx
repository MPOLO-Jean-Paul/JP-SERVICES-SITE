import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowDown, ArrowRight, CalendarCheck, GraduationCap, Rows3, SearchCheck, Video } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { PageHero } from "@/components/site/page-hero";
import { Catalog, type CatalogItem, type DomainChip } from "@/components/formations/catalog";
import { listFormations } from "@/server/services/formations";
import { excerpt } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";
import { CtaBand } from "@/components/site/cta-band";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({ title: "Formations", description: "Catalogue des formations JP-Services : développement web, bureautique, marketing digital, data et management. Comparez les niveaux, tarifs et prochaines sessions.", path: "/formations" });

export default async function FormationsPage() {
  const locale = await getLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const trainingRequest = "/contact?sujet=" + encodeURIComponent(tr("Demande de formation", "Training request"));
  const formations = await listFormations().catch(() => []);
  const items: CatalogItem[] = formations.map((f) => ({
    id: f.id,
    titre: f.titre,
    excerpt: excerpt(f.description, 150) || tr("Un parcours structuré pour développer une compétence directement applicable.", "A structured path to develop a practical skill."),
    search: `${f.titre} ${f.description} ${f.domain.label} ${f.niveau}`.toLowerCase(),
    domainSlug: f.domain.slug,
    domainLabel: f.domain.label,
    domainIcon: f.domain.icon,
    niveau: f.niveau?.trim() || tr("Niveau ouvert", "Open level"),
    prix: Number(f.prix),
    duree: f.duree,
    dateDebut: f.dateDebut,
    dateTs: f.dateDebut ? new Date(f.dateDebut).getTime() : Number.MAX_SAFE_INTEGER,
    modules: f.modules.length,
    image: f.image,
  }));
  const domainMap = new Map<string, DomainChip>();
  for (const f of formations) {
    const d = domainMap.get(f.domain.slug) ?? { slug: f.domain.slug, label: f.domain.label, icon: f.domain.icon, count: 0 };
    d.count++;
    domainMap.set(f.domain.slug, d);
  }
  const levels = Array.from(new Set(items.map((i) => i.niveau))).sort((a, b) => a.localeCompare(b, locale));

  return (
    <>
      <PageHero
        illustration="/illustrations/apprendre-partout.svg"
        tone="violet"
        asideOnMobile
        eyebrow={tr("Catalogue des formations", "Course catalogue")}
        title={tr("Développez vos compétences. Donnez-leur une application concrète.", "Develop your skills. Put them into practice.")}
        text={tr("Explorez les formations publiées par JP-SERVICES. Comparez les programmes et les informations disponibles pour choisir avec précision.", "Explore the courses published by JP-SERVICES. Compare programmes and available details to make an informed choice.")}
        actions={
          <>
            {items.length ? <a href="#catalogue" data-testid="training-primary" className={buttonVariants({ variant: "dark", size: "lg" })}>
              {tr("Parcourir le catalogue", "Browse the catalogue")} <ArrowDown />
            </a> : <Link href={trainingRequest} data-testid="training-primary" className={buttonVariants({ variant: "dark", size: "lg" })}>
              {tr("Demander une formation", "Request training")} <ArrowRight />
            </Link>}
            <Link href="/formations-en-ligne" className={buttonVariants({ variant: "outline", size: "lg" })}>
              <Video /> {tr("Sessions en direct", "Live sessions")}
            </Link>
          </>
        }
        aside={
          <div className="jp-directory-guide" aria-label={tr("Étapes pour choisir une formation", "Steps to choose a course")}>
            <span>{tr("Votre parcours", "Your learning path")}</span>
            <p>{tr("Une bonne formation commence par un besoin clairement identifié.", "Good training starts with a clearly identified need.")}</p>
            {[tr("Définir votre objectif", "Define your goal"),tr("Lire les informations publiées", "Read published details"),tr("Demander les précisions utiles", "Ask for clarification")].map((item,i)=>
              <div className="jp-directory-guide-row" key={item}><small>{String(i+1).padStart(2,"0")}</small><strong>{item}</strong></div>
            )}
          </div>
        }
      />

      <section className="section">
        <div className="shell">
          {items.length ? (
            <Suspense fallback={null}>
              <Catalog items={items} domains={Array.from(domainMap.values()).sort((a, b) => a.label.localeCompare(b.label, locale))} levels={levels} />
            </Suspense>
          ) : (
            <EmptyState
              icon={GraduationCap}
              title={tr("Le catalogue est en préparation", "The catalogue is being prepared")}
              text={tr("Aucun programme n’est publié actuellement. Écrivez-nous pour préciser vos besoins ; les formations apparaîtront ici lorsque leurs informations seront confirmées.", "No programme is published at the moment. Tell us what you need; courses will appear here when their details are confirmed.")}
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Link href={trainingRequest} className={buttonVariants({ variant: "dark" })}>{tr("Demander une formation", "Request training")}</Link>
                  <Link href="/contact" className={buttonVariants({ variant: "outline" })}>{tr("Nous contacter", "Contact us")}</Link>
                </div>
              }
            />
          )}
        </div>
      </section>

      <section className="section border-t bg-canvas-soft">
        <div className="shell">
          <SectionHeading kicker={tr("Bien choisir", "Choose well")} title={tr("Un parcours clair, de la découverte à la pratique.", "A clear path from discovery to practice.")} text={tr("Chaque fiche vous donne les informations utiles avant de vous engager.", "Each course listing gives you the information you need before committing.")} action={<Link href="/aide" className={buttonVariants({ variant: "outline" })}>{tr("Besoin de conseils ?", "Need advice?")} <ArrowRight /></Link>} />
          <ol className="jp-directory-steps mt-12">
            {[
              { Icon: SearchCheck, title: tr("Comparez", "Compare"), text: tr("Filtrez par domaine, niveau, durée et tarif pour identifier la formation adaptée.", "Filter by subject, level, duration and price to find the right course.") },
              { Icon: Rows3, title: tr("Consultez le programme", "Review the programme"), text: tr("Découvrez les modules, le déroulement et les prochaines dates avant l’inscription.", "Review modules, structure and upcoming dates before enrolling.") },
              { Icon: CalendarCheck, title: tr("Planifiez", "Plan"), text: tr("Après inscription, proposez vos disponibilités et suivez la validation de votre planning.", "After enrolment, suggest your availability and track schedule approval.") },
            ].map(({ Icon, title, text }, i) => (
              <li key={title} className="jp-directory-step">
                <div className="flex items-center justify-between">
                  <Icon className="size-5" />
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                </div>
                <h3 className="h3 mt-6">{title}</h3>
                <p className="mt-2 text-copy">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <CtaBand title={tr("Vous ne trouvez pas la formation qu’il vous faut ?", "Can't find the right course?")} text={tr("Dites-nous ce que vous voulez apprendre : nous vous orientons vers le bon parcours ou organisons une session adaptée.", "Tell us what you want to learn: we will guide you towards the right path or arrange a suitable session.")} href={trainingRequest} label={tr("Demander une formation", "Request training")} secondary={{ href: "/formations-en-ligne", label: tr("Sessions en direct", "Live sessions") }} />
    </>
  );
}

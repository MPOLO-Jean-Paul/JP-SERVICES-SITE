import { getLocale } from "next-intl/server";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, ChevronRight, MessageCircle } from "lucide-react";
import { localizedServices, serviceContactHref } from "@/lib/services";
import { servicesHref } from "@/lib/services-url";
import { ServicesAddress } from "@/components/site/services-address";
import { jsonLd, pageMetadata, SITE_URL } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Nos services",
  description: "Applications web et mobiles, sites professionnels, logiciels métiers, monétisation et automatisation, graphisme, encadrement et formation informatique à Lubumbashi.",
  path: "/services",
});

const PROCESS = [
  { title: "Échange", text: "Nous écoutons votre besoin, vos objectifs et vos contraintes, sur place ou à distance." },
  { title: "Proposition", text: "Vous recevez une proposition claire : contenu, délai et budget, sans surprise." },
  { title: "Réalisation", text: "Nous réalisons le travail par étapes et vous montrons l’avancement à chaque jalon." },
  { title: "Suivi", text: "Livraison, prise en main et accompagnement après la mise en service." },
];

export default async function ServicesPage() {
  const locale = await getLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const SERVICES = localizedServices(locale);
  const quoteHref = "/contact?sujet=" + encodeURIComponent(tr("Demande de devis", "Quote request"));
  const processSteps = locale === "en" ? [
    { title: "Discussion", text: "We listen to your needs, goals and constraints, in person or remotely." },
    { title: "Proposal", text: "You receive a clear proposal: scope, timeline and budget." },
    { title: "Delivery", text: "We work in stages and show you progress at every milestone." },
    { title: "Follow-up", text: "Delivery, onboarding and support after launch." },
  ] : PROCESS;
  return (
    <>
      <Suspense fallback={null}><ServicesAddress serviceSlugs={SERVICES.map((service) => service.slug)} /></Suspense>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
        "@type": "ItemList",
        name: "Services JP-Services",
        itemListElement: SERVICES.map((s, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Service", name: s.title, description: s.text, provider: { "@type": "Organization", name: "JP-Services", url: SITE_URL }, areaServed: "CD" } })),
      })} />

      {/* En-tête */}
      <section className="jp-svc-hero" aria-labelledby="services-title">
        <div className="shell jp-svc-hero-inner">
          <nav aria-label={tr("Fil d’Ariane", "Breadcrumb")} className="jp-breadcrumb justify-center">
            <Link href="/">{tr("Accueil", "Home")}</Link><span aria-hidden>›</span><span aria-current="page">{tr("Nos services", "Our services")}</span>
          </nav>
          <h1 id="services-title">{tr("Des services pensés ", "Services designed ")}<em>{tr("pour faire avancer vos projets.", "to move your projects forward.")}</em></h1>
          <p className="jp-svc-hero-lead">{tr("Applications, sites, logiciels, visuels et formations : une seule équipe, à Lubumbashi et à distance, pour passer de l’idée à la réalisation.", "Applications, websites, software, visuals and training: one team in Lubumbashi and remotely, taking you from idea to delivery.")}</p>
          <div className="jp-svc-hero-actions">
            <Link href={quoteHref} className="jp-action jp-action-primary">{tr("Demander un devis ", "Request a quote ")}<ArrowRight aria-hidden className="size-4" /></Link>
            <Link href={servicesHref("sommaire") + "#services"} prefetch={false} className="jp-action jp-action-text">{tr("Découvrir les services", "Explore services")}</Link>
          </div>
          <ul className="jp-svc-orbit" aria-hidden="true">
            {SERVICES.map((s, i) => (
              <li key={s.slug} style={{ animationDelay: `${i * 70}ms` }}><Image src={s.avatar} width={240} height={240} alt="" unoptimized priority={i < 4} /></li>
            ))}
          </ul>
        </div>
      </section>

      {/* Sommaire collant */}
      <nav aria-label={tr("Aller à un service", "Jump to a service")} className="jp-svc-index">
        <div className="shell">
          <p className="jp-svc-index-hint"><ChevronRight aria-hidden className="size-4 shrink-0" />{tr("Faites défiler pour voir les sept services", "Scroll to see all seven services")}</p>
          <div className="jp-svc-index-track">
          {SERVICES.map((s, i) => (
            <Link key={s.slug} href={servicesHref("sommaire", s.slug)} prefetch={false}><span>{String(i + 1).padStart(2, "0")}</span>{s.title}</Link>
          ))}
        </div></div>
      </nav>

      {/* Services */}
      <section id="services" className="jp-svc-list" aria-label={tr("Nos services", "Our services")}>
        <div className="shell">
          {SERVICES.map((s, i) => (
            <article key={s.slug} id={s.slug} className="jp-service-card jp-svc-row reveal" data-tone={s.tone} data-flip={i % 2 === 1}>
              <div className="jp-svc-visual">
                <Image src={s.avatar} width={240} height={240} alt="" unoptimized loading="lazy" className="jp-svc-avatar" />
                <span className="jp-svc-visual-icon"><s.Icon aria-hidden /></span>
              </div>
              <div className="jp-svc-body">
                <p className="jp-svc-number">{String(i + 1).padStart(2, "0")} <span>/ {String(SERVICES.length).padStart(2, "0")}</span></p>
                <h2>{s.title}</h2>
                <p className="jp-svc-text">{s.text}</p>
                <ul className="jp-svc-points">
                  {s.points.map((p) => <li key={p}><Check aria-hidden className="size-4" />{p}</li>)}
                </ul>
                <div className="jp-svc-actions">
                  <Link href={serviceContactHref(s)} className="jp-svc-cta">{tr("Demander ce service ", "Request this service ")}<ArrowRight aria-hidden className="size-4" /></Link>
                  <Link href={`/contact?sujet=${encodeURIComponent(tr("Question : ", "Question: ") + s.title)}`} className="jp-svc-ask"><MessageCircle aria-hidden className="size-4" />{tr("Poser une question", "Ask a question")}</Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Démarche */}
      <section className="jp-svc-process" aria-labelledby="process-title">
        <div className="shell">
          <div className="jp-section-intro-center">
            <p className="jp-overline">{tr("Notre démarche", "Our approach")}</p>
            <h2 id="process-title">{tr("Quatre étapes, pour chaque projet.", "Four steps for every project.")}</h2>
          </div>
          <ol className="jp-svc-steps reveal-stagger">
            {processSteps.map((p, i) => (
              <li key={p.title}><span className="jp-svc-step-n">{i + 1}</span><h3>{p.title}</h3><p>{p.text}</p></li>
            ))}
          </ol>
        </div>
      </section>

      {/* Appel final */}
      <section className="shell jp-svc-final-wrap">
        <div className="jp-service-band">
          <div>
            <h2>{tr("Un projet qui ne rentre dans aucune case ?", "A project that doesn't fit a category?")}</h2>
            <p>{tr("Décrivez-nous votre besoin : nous vous répondons avec une proposition claire, un délai et un budget.", "Describe your needs: we will respond with a clear proposal, timeline and budget.")}</p>
          </div>
          <Link href={quoteHref} className="jp-action jp-action-light">{tr("Demander un devis ", "Request a quote ")}<ArrowRight aria-hidden className="size-4" /></Link>
        </div>
      </section>
    </>
  );
}

import { catalogueHref } from "@/lib/catalogue-url";
import { getLocale } from "next-intl/server";
import Link from "next/link";
import Image from "next/image";
import { MaterialIcon } from "@/components/ui/material-symbol";
import { PromoCarousel } from "@/components/home/promo-carousel";
import { TestimonialsCarousel, type PublishedTestimonial } from "@/components/home/testimonials-carousel";
import { getSettings } from "@/server/services/settings";
import { PathFinder } from "@/components/home/path-finder";
import { getCurrentUser } from "@/server/auth/session";
import { listActualites } from "@/server/services/content";
import { listFormations, listUpcomingFormations } from "@/server/services/formations";
import { excerpt, formatDate, formatPrice } from "@/lib/utils";
import { SITE_URL, jsonLd } from "@/lib/seo";
import { localizedServices } from "@/lib/services";
import { servicesHref } from "@/lib/services-url";
import { AutoScrollRow } from "@/components/home/auto-scroll-row";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: `${SITE_URL}/` } };

const areas = [
  {
    number: "01", name: "Formations numériques", label: "Apprendre",
    description: "Des contenus organisés par compétences, des exercices et un parcours à construire étape par étape.",
    href: "/formations", illustration: "/illustrations/domaine-formations.svg",
  },
  {
    number: "02", name: "Logiciels & outils", label: "Utiliser",
    description: "Retrouvez les ressources numériques publiées et les outils utiles à votre activité.",
    href: "/logiciels", illustration: "/illustrations/domaine-logiciels.svg",
  },
  {
    number: "03", name: "Solutions & projets", label: "Réaliser",
    description: "Des solutions pensées pour les besoins des organisations, de l'idée à sa mise en œuvre.",
    href: "/projets", illustration: "/illustrations/domaine-projets.svg",
  },
] as const;

const method = [
  { number: "01", illustration: "/illustrations/formateur-en-ligne.svg", name: "Comprendre", description: "Partir d'un besoin précis. Définir ce que vous voulez apprendre, améliorer ou construire." },
  { number: "02", illustration: "/illustrations/apprendre-partout.svg", name: "Pratiquer", description: "Avancer avec une démarche concrète, des exemples utiles et des étapes compréhensibles." },
  { number: "03", illustration: "/illustrations/projet-equipe.svg", name: "Appliquer", description: "Transformer les acquis en méthodes, en outils et en réalisations qui servent vraiment." },
];

export default async function HomePage() {
  const locale = await getLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const SERVICES = localizedServices(locale);
  const localizedAreas = locale === "en" ? areas.map((a,i)=>({...a,...[{"name":"Digital training","label":"Learn","description":"Skill-based content, exercises and a learning path built step by step."},{"name":"Software & tools","label":"Use","description":"Find published digital resources and tools useful to your work."},{"name":"Solutions & projects","label":"Build","description":"Solutions designed around organisational needs, from idea to implementation."}][i]})) : areas;
  const localizedMethod = locale === "en" ? method.map((a,i)=>({...a,...[{"name":"Understand","description":"Start with a specific need. Define what you want to learn, improve or build."},{"name":"Practise","description":"Move forward with a practical approach, useful examples and clear steps."},{"name":"Apply","description":"Turn what you learn into methods, tools and outcomes that truly help."}][i]})) : method;
  const trainingRequest = "/contact?sujet=" + encodeURIComponent(tr("Demande de formation", "Training request"));
  const [formations, actualites, user, settings, catalogue] = await Promise.all([
    listUpcomingFormations(3).catch(() => []),
    listActualites(3).catch(() => []),
    getCurrentUser().catch(() => null),
    getSettings(),
    listFormations().catch(() => []),
  ]);
  const trainingHref = catalogue.length ? catalogueHref("/formations","home") : trainingRequest;
  const trainingLabel = catalogue.length ? tr("Explorer les formations", "Explore training") : tr("Demander une formation", "Request training");
  // No invented reviews: only quotes explicitly published by an administrator.
  const testimonials: PublishedTestimonial[] = [1, 2, 3]
    .map((index) => ({
      name: (settings["temoignage_" + index + "_auteur"] ?? "").trim().slice(0, 90),
      role: (settings["temoignage_" + index + "_fonction"] ?? "").trim().slice(0, 120),
      quote: (settings["temoignage_" + index + "_citation"] ?? "").trim().slice(0, 500),
      published: settings["temoignage_" + index + "_publier"] === "1",
    }))
    .filter((item) => item.published && item.name.length > 1 && item.quote.length >= 15)
    .map(({ name, role, quote }) => ({ name, role, quote }));
  const preview = process.env.JP_PREVIEW_MODE === "1";
  const memberLink = user ? "/profil" : preview ? "/contact" : "/inscription";
  const memberLabel = user ? tr("Accéder à mon espace", "Go to my account") : preview ? tr("Parler de votre besoin", "Discuss your needs") : tr("Rejoindre JP-Services", "Join JP-Services");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
        "@type": "EducationalOrganization",
        name: "JP-Services",
        url: SITE_URL,
        address: { "@type": "PostalAddress", addressLocality: "Lubumbashi", addressCountry: "CD" },
      })} />

      <section className="jp-hero" aria-labelledby="home-title">
        <div className="shell jp-hero-layout">
          <div className="jp-hero-main">
            <p className="jp-overline"><span className="jp-overline-mark" />{tr(" Formations ", " Training ")}<span className="jp-overline-separator">·</span>{tr(" Logiciels ", " Software ")}<span className="jp-overline-separator">·</span>{tr(" Projets", " Projects")}</p>
            <h1 id="home-title">{tr("Le numérique ", "Digital technology ")}<span>{tr("en action.", "in action.")}</span></h1>
            <p className="jp-hero-lead">{tr("Formations pratiques, logiciels et solutions numériques pour apprendre, créer et concrétiser vos projets.", "Practical training, software and digital solutions to learn, create and bring your projects to life.")}</p>
            <div className="jp-hero-actions">
              <Link href={trainingHref} className="jp-action jp-action-primary" data-testid="home-training-primary">{trainingLabel} <MaterialIcon name="north_east" size={18} /></Link>
              <Link href={memberLink} className="jp-action jp-action-text">{memberLabel} <MaterialIcon name="arrow_forward" size={17} /></Link>
            </div>
            <p className="jp-hero-support"><MaterialIcon name="location_on" size={15} />{tr(" Disponible sur place et à distance", " Available in person and remotely")}</p>
          </div>
          <figure className="jp-hero-art" aria-hidden="true">
            <Image src="/illustrations/hero-apprenante.svg" width={600} height={520} alt="" priority unoptimized className="jp-hero-art-image" />
            <div className="jp-hero-chip jp-hero-chip-progress">
              <strong>Module 3 / 5</strong>
              <span className="jp-hero-chip-bar"><span /></span>
              <small>{tr("Votre progression", "Your progress")}</small>
            </div>
            <div className="jp-hero-chip jp-hero-chip-live"><span className="jp-hero-chip-dot" />{tr("Exemple de session", "Example session")}</div>
            <div className="jp-hero-chip jp-hero-chip-check"><MaterialIcon name="check" size={18} />{tr("Exercice validé", "Exercise completed")}</div>
          </figure>
        </div>
        <nav className="shell jp-hero-start" aria-label={tr("Votre point de départ", "Your starting point")}>
          {([
            ["/formations", tr("Développer une compétence", "Develop a skill")],
            ["/logiciels", tr("Découvrir un outil", "Discover a tool")],
            ["/scolia", tr("Explorer SCOLIA Pro", "Explore SCOLIA Pro")],
            ["/contact", tr("Parler d’un projet", "Discuss a project")],
          ] as const).map(([href, label], index) => (
            <Link key={href} href={href} className="jp-hero-start-link">
              <span>{String(index + 1).padStart(2, "0")}</span><strong>{label}</strong><MaterialIcon name="north_east" size={18} />
            </Link>
          ))}
        </nav>
      </section>

      <PromoCarousel />

      <section className="jp-section jp-areas" aria-labelledby="areas-title">
        <div className="shell jp-areas-layout">
          <div className="jp-sticky-intro">
            <p className="jp-overline">{tr("Nos domaines", "Our areas")}</p>
            <h2 id="areas-title">{tr("Un savoir-faire, ", "One expertise, ")}<em>{tr("plusieurs solutions.", "many solutions.")}</em></h2>
            <p>{tr("Chaque besoin a son propre parcours. Choisissez une direction et accédez directement aux contenus correspondants.", "Every need has its own path. Choose a direction and explore the relevant resources.")}</p>
            <PathFinder />
          </div>
          <div className="jp-areas-list">
            {localizedAreas.map(area => <Link href={area.href} key={area.number} className="jp-area-link">
              <span className="jp-area-number">{area.number}</span>
              <div><span className="jp-area-kicker">{area.label}</span><h3>{area.name}</h3><p>{area.description}</p></div>
              <span className="jp-area-visual jp-area-illustration"><Image src={area.illustration} width={300} height={220} alt="" loading="lazy" unoptimized /></span>
              <MaterialIcon name="north_east" size={21} className="jp-area-arrow" />
            </Link>)}
          </div>
        </div>
      </section>

      <section className="jp-section jp-home-services" aria-labelledby="services-title">
        <div className="shell">
          <div className="jp-section-heading">
            <div><p className="jp-overline">{tr("Nos services", "Our services")}</p><h2 id="services-title">{tr("Ce que nous ", "What we ")}<em>{tr("réalisons pour vous.", "do for you.")}</em></h2></div>
            <Link href={servicesHref("home")} className="jp-inline-link">{tr("Tous nos services ", "All our services ")}<MaterialIcon name="north_east" size={18} /></Link>
          </div>
          <AutoScrollRow className="jp-hsvc-grid" label={tr("Nos services", "Our services")}>
            {SERVICES.map((service, index) => (
              <Link key={service.slug} href={servicesHref("home", service.slug)} className="jp-hsvc" data-tone={service.tone} role="listitem">
                <span className="jp-hsvc-visual" aria-hidden="true">
                  <span className="jp-hsvc-num">{String(index + 1).padStart(2, "0")}</span>
                  <Image src={service.avatar} width={240} height={240} alt="" unoptimized loading="lazy" className="jp-hsvc-avatar" />
                  <span className="jp-hsvc-icon"><service.Icon /></span>
                </span>
                <span className="jp-hsvc-body">
                  <h3>{service.title}</h3>
                  <p>{service.short}</p>
                  <span className="jp-hsvc-more">{tr("Découvrir ", "Discover ")}<MaterialIcon name="arrow_forward" size={16} /></span>
                </span>
              </Link>
            ))}
            <Link href="/contact?sujet=Demande%20de%20devis" className="jp-hsvc jp-hsvc-quote" role="listitem">
              <span className="jp-hsvc-quote-art" aria-hidden="true">
                {SERVICES.slice(0, 4).map((s) => <Image key={s.slug} src={s.avatar} width={240} height={240} alt="" unoptimized loading="lazy" />)}
              </span>
              <span className="jp-hsvc-body">
                <h3>{tr("Un besoin précis ?", "A specific need?")}</h3>
                <p>{tr("Présentez votre projet : nous vous répondons avec une proposition claire, un délai et un budget.", "Tell us about your project: we will respond with a clear proposal, timeline and budget.")}</p>
                <span className="jp-hsvc-more">{tr("Demander un devis ", "Request a quote ")}<MaterialIcon name="arrow_forward" size={16} /></span>
              </span>
            </Link>
          </AutoScrollRow>
        </div>
      </section>

      <section className="jp-section jp-learning" aria-labelledby="learning-title">
        <div className="shell">
          <div className="jp-section-heading">
            <div><p className="jp-overline">{tr("Se former", "Training")}</p><h2 id="learning-title">{tr("Les prochaines ", "Upcoming ")}<em>{tr("formations.", "courses.")}</em></h2></div>
            <Link href={trainingHref} className="jp-inline-link">{catalogue.length ? tr("Consulter le catalogue", "View the catalogue") : trainingLabel} <MaterialIcon name="north_east" size={18} /></Link>
          </div>
          {formations.length ? <div className="jp-course-list">
            {formations.map((formation, index) => <Link href={"/formations/" + formation.id} className="jp-course-row" key={formation.id}>
              <span className="jp-course-index">{String(index+1).padStart(2,"0")}</span>
              <div className="jp-course-primary">
                <span className="jp-course-domain">{formation.domain.label}</span>
                <h3>{formation.titre}</h3>
                <p>{excerpt(formation.description, 138)}</p>
              </div>
              <div className="jp-course-detail">
                {formation.duree ? <span><MaterialIcon name="schedule" size={14} />{formation.duree}</span> : null}
                {formation.dateDebut ? <span><MaterialIcon name="calendar_month" size={14} />{formatDate(formation.dateDebut, locale, { day:"numeric", month:"short", year:"numeric" })}</span> : null}
                <strong>{formatPrice(Number(formation.prix), locale)}</strong>
              </div>
              <MaterialIcon name="north_east" size={21} className="jp-course-arrow" />
            </Link>)}
          </div> : <div className="jp-learning-empty">
            <span className="jp-empty-symbol"><MaterialIcon name="school" size={31} /></span>
            <div><h3>{tr("Le programme se construit.", "The programme is taking shape.")}</h3><p>{tr("Aucune session annoncée pour le moment. Parcourez les domaines ou contactez-nous pour présenter vos objectifs.", "No sessions are announced at the moment. Browse the subjects or contact us to discuss your goals.")}</p></div>
            <Link href={trainingHref} className="jp-inline-link">{catalogue.length ? tr("Voir les domaines", "Browse subjects") : trainingLabel} <MaterialIcon name="arrow_forward" size={18} /></Link>
          </div>}
        </div>
      </section>

      <section className="jp-section jp-method" aria-labelledby="method-title">
        <div className="shell">
          <div className="jp-section-heading">
            <div><p className="jp-overline">{tr("Notre approche", "Our approach")}</p><h2 id="method-title">{tr("Apprendre ", "Learn ")}<em>{tr("par la pratique.", "through practice.")}</em></h2></div>
            <p className="jp-section-aside">{tr("Une méthode simple pour garder le cap : comprendre un problème, travailler concrètement et mesurer la progression.", "A simple method: understand a problem, work on it in practice and measure progress.")}</p>
          </div>
          <div className="jp-method-grid">{localizedMethod.map(step=><div key={step.number} className="jp-method-step">
            <Image className="jp-method-illustration" src={step.illustration} width={400} height={400} alt="" loading="lazy" unoptimized />
            <span>{step.number}</span><div className="jp-method-rule"/><h3>{step.name}</h3><p>{step.description}</p>
          </div>)}</div>
        </div>
      </section>

      <section className="jp-scolia-section" aria-labelledby="scolia-title">
        <div className="shell jp-scolia-grid">
          <div className="jp-scolia-main">
            <p className="jp-overline">{tr("Logiciel métier ", "Business software ")}<span className="jp-scolia-status">{tr("En développement", "In development")}</span></p>
            <h2 id="scolia-title">SCOLIA Pro. <em>{tr("La gestion scolaire simplifiée.", "School management made simpler.")}</em></h2>
            <p>{tr("Un projet logiciel conçu autour des opérations quotidiennes des établissements : suivi des apprenants, encaissements, organisation de la scolarité et pilotage des informations.", "Software designed for daily school operations: student tracking, payments, academic management and information reporting.")}</p>
            <div className="jp-scolia-actions">
              <Link href="/scolia" className="jp-action jp-action-light">{tr("Découvrir le projet ", "Explore the project ")}<MaterialIcon name="north_east" size={18} /></Link>
              <Link href="/contact?sujet=SCOLIA%20Pro" className="jp-action jp-action-light-text">{tr("Poser une question ", "Ask a question ")}<MaterialIcon name="arrow_forward" size={18} /></Link>
            </div>
          </div>
          <div className="jp-scolia-index" aria-label={tr("Domaines couverts par le projet", "Areas covered by the project")}>
            <figure className="jp-scolia-photo jp-scolia-illustration">
              <Image src="/illustrations/scolia-gestion.svg" width={560} height={340} alt={tr("Illustration de SCOLIA Pro : un établissement scolaire, son tableau de bord et un reçu de paiement", "Illustration of SCOLIA Pro: a school, dashboard and payment receipt")} loading="lazy" unoptimized />
            </figure>
            <div className="jp-scolia-index-top"><span>{tr("Domaines couverts", "Areas covered")}</span><span>{tr("Version en construction", "Version in development")}</span></div>
            {[tr("Gestion des apprenants", "Student management"),tr("Finances & encaissements", "Finance & payments"),tr("Scolarité & évaluations", "Academics & assessments"),tr("Rapports & administration", "Reports & administration")].map((name,i)=><div key={name} className="jp-scolia-index-row">
              <span>{String(i+1).padStart(2,"0")}</span><strong>{name}</strong><MaterialIcon name="check" size={17} />
            </div>)}
            <div className="jp-scolia-index-bottom"><span>{tr("Un établissement, une vue d’ensemble", "One school, one overview")}</span><span>{tr("Suivi centralisé", "Centralised tracking")}</span></div>
          </div>
        </div>
      </section>

      <TestimonialsCarousel testimonials={testimonials} />

      {actualites.length > 0 ? <section className="jp-section jp-news" aria-labelledby="news-title">
        <div className="shell">
          <div className="jp-section-heading"><div><p className="jp-overline">{tr("Journal", "Journal")}</p><h2 id="news-title">{tr("Les dernières ", "Latest ")}<em>{tr("publications.", "posts.")}</em></h2></div>
            <Link href="/actualites" className="jp-inline-link">{tr("Toutes les actualités ", "All news ")}<MaterialIcon name="north_east" size={18} /></Link>
          </div>
          <div className="jp-news-list">{actualites.map(a=><Link key={a.id} href={"/actualites/"+a.id} className="jp-news-row">
            <span className="jp-news-date">{formatDate(a.datePublication,locale,{day:"numeric",month:"short",year:"numeric"})}</span>
            <h3>{a.titre}</h3><MaterialIcon name="chevron_right" size={20} />
          </Link>)}</div>
        </div>
      </section> : null}

      <section className="jp-finale" aria-labelledby="finale-title">
        <div className="shell jp-finale-layout">
          <div><p className="jp-overline">{tr("Parlons de votre prochaine étape", "Let’s discuss your next step")}</p><h2 id="finale-title">{tr("Un projet ? ", "A project? ")}<em>{tr("Parlons-en.", "Let’s talk.")}</em></h2></div>
          <Link href="/contact" className="jp-finale-link">{tr("Nous contacter ", "Contact us ")}<MaterialIcon name="north_east" size={22} /></Link>
        </div>
      </section>
    </>
  );
}

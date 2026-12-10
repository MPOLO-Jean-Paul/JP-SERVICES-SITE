"use client";
import { useLocale } from "next-intl";

import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useRotatingGallery } from "./use-rotating-gallery";

const INTERVAL_MS = 7200;
const posters = [
  {
    label: "Formations",
    kicker: "01 — Apprendre",
    title: "Des compétences pour passer à l’action.",
    text: "Des parcours pratiques et des projets concrets pour progresser dans le numérique.",
    action: "Découvrir les formations",
    href: "/formations",
    image: "/illustrations/apprendre-partout.svg",
    alt: "Illustration d’une apprenante qui suit sa formation sur ordinateur",
  },
  {
    label: "Logiciels",
    kicker: "02 — Utiliser",
    title: "Les bons outils. Au bon endroit.",
    text: "Logiciels et ressources numériques pour simplifier le quotidien et gagner en efficacité.",
    action: "Explorer les logiciels",
    href: "/logiciels",
    image: "/illustrations/formateur-en-ligne.svg",
    alt: "Illustration d’une séance en visioconférence avec un formateur",
  },
  {
    label: "Solutions",
    kicker: "03 — Construire",
    title: "Des idées qui deviennent des solutions.",
    text: "De la première idée à un outil adapté, donnons une forme concrète à vos projets.",
    action: "Présenter un projet",
    href: "/contact?sujet=Projet%20num%C3%A9rique",
    image: "/illustrations/projet-equipe.svg",
    alt: "Illustration de deux personnes qui présentent un projet sur un tableau",
  },
] as const;

export function PromoCarousel() {
  const locale = useLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const localizedPosters = locale === "en" ? posters.map((p,i)=>({...p,...[{"label":"Training","kicker":"01 — Learn","title":"Skills to put into action.","text":"Practical learning paths and concrete projects to advance your digital skills.","action":"Explore training","alt":"Illustration of a learner following a course on a computer"},{"label":"Software","kicker":"02 — Use","title":"The right tools. In the right place.","text":"Software and digital resources to simplify daily work and improve efficiency.","action":"Explore software","alt":"Illustration of a video session with a trainer"},{"label":"Solutions","kicker":"03 — Build","title":"Ideas that become solutions.","text":"From the first idea to a suitable tool, we give your projects a concrete shape.","action":"Present a project","alt":"Illustration of two people presenting a project on a board"}][i]})) : posters;
  const { rootRef, trackRef, active, playing, manualPause, reduceMotion, goTo, onScroll, togglePause, onMouseEnter, onMouseLeave, onFocusCapture, onBlurCapture } = useRotatingGallery(posters.length, INTERVAL_MS);
  return (
    <section className="jp-campaigns jp-section" aria-labelledby="jp-campaign-heading">
      <div className="shell">
        <div className="jp-campaign-heading jp-section-heading">
          <div>
            <p className="jp-overline">{tr("À la une", "Featured")}</p>
            <h2 id="jp-campaign-heading">{tr("Le numérique, ", "Digital technology, ")}<em>{tr("en mouvement.", "in motion.")}</em></h2>
          </div>
          <p className="jp-section-aside">{tr("Trois façons d’apprendre, d’utiliser et de construire avec nos services.", "Three ways to learn, use and build with our services.")}</p>
        </div>
        <div className="jp-auto-gallery jp-promo-gallery" ref={rootRef}
          data-paused={!playing} data-reduced-motion={reduceMotion}
          onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}
          onFocusCapture={onFocusCapture} onBlurCapture={onBlurCapture}>
          <div ref={trackRef} className="jp-promo-track" onScroll={onScroll}
            role="region" aria-roledescription={tr("carrousel", "carousel")} aria-label={tr("Affiches des activités JP-Services", "JP-Services activity posters")} aria-live="off">
            {localizedPosters.map((poster, index) => (
              <article key={poster.label} className="jp-promo-slide" role="group"
                aria-roledescription={tr("diapositive", "slide")} aria-label={String(index + 1) + tr(" sur ", " of ") + posters.length}>
                <Image src={poster.image} alt={poster.alt} width={400} height={400}
                  unoptimized priority={index === 0} className="jp-promo-illustration" />
                <div className="jp-promo-shade" aria-hidden="true" />
                <div className="jp-promo-art" aria-hidden="true"><span /><span /><span /></div>
                <div className="jp-promo-copy">
                  <div className="jp-promo-label"><span className="jp-promo-dot" />{poster.label}</div>
                  <p className="jp-promo-kicker">{poster.kicker}</p>
                  <h3>{poster.title}</h3>
                  <p className="jp-promo-description">{poster.text}</p>
                  <Link href={poster.href} className="jp-promo-cta">
                    {poster.action} <ChevronRight aria-hidden="true" className="size-5" />
                  </Link>
                </div>
                <span className="jp-promo-counter" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")} / {String(posters.length).padStart(2, "0")}
                </span>
              </article>
            ))}
          </div>
          <div className="jp-promo-controls">
            <p>{tr("Explorez nos domaines", "Explore our areas")}</p>
            <div className="jp-gallery-dots" role="group" aria-label={tr("Choisir une affiche", "Choose a poster")}>
              {localizedPosters.map((poster, index) => (
                <button key={poster.label} type="button"
                  className="jp-gallery-dot" aria-current={active === index ? "true" : undefined}
                  aria-label={tr("Afficher l’affiche ", "Show poster ") + (index + 1) + " : " + poster.kicker}
                  onClick={() => goTo(index)}>
                  <span />
                </button>
              ))}
            </div>
            <div className="jp-gallery-actions">
              <button type="button" className="jp-gallery-icon" onClick={() => goTo(active - 1)} aria-label={tr("Affiche précédente", "Previous poster")}>
                <ChevronLeft aria-hidden="true" className="size-5" />
              </button>
              <button type="button" className="jp-gallery-icon" onClick={togglePause}
                aria-label={manualPause ? tr("Reprendre le défilement automatique", "Resume automatic scrolling") : tr("Mettre le défilement automatique en pause", "Pause automatic scrolling")}
                aria-pressed={manualPause}>
                {manualPause ? <Play aria-hidden="true" className="size-4" /> : <Pause aria-hidden="true" className="size-4" />}
              </button>
              <button type="button" className="jp-gallery-icon" onClick={() => goTo(active + 1)} aria-label={tr("Affiche suivante", "Next poster")}>
                <ChevronRight aria-hidden="true" className="size-5" />
              </button>
            </div>
          </div>
          <div className="jp-promo-progress" aria-hidden="true">
            <span key={active} style={{ animationDuration: String(INTERVAL_MS) + "ms" }} />
          </div>
        </div>
        <div className="jp-campaign-ticker" aria-label={tr("Formations, logiciels, solutions numériques, accompagnement et SCOLIA Pro", "Training, software, digital solutions, support and SCOLIA Pro")}>
          <div className="jp-campaign-ticker-track" aria-hidden="true">
            {[0,1].map((copy) => (
              <div key={copy} className="jp-campaign-ticker-group">
                {[tr("Formations pratiques", "Practical training"),tr("Développement logiciel", "Software development"),tr("Solutions métiers", "Business solutions"),tr("Accompagnement", "Support"),"SCOLIA Pro"].map((label) => (
                  <span key={label}>{label}<span className="jp-ticker-dot" /></span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";
import { useLocale } from "next-intl";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useRotatingGallery } from "./use-rotating-gallery";

export type PublishedTestimonial = { name: string; role: string; quote: string };

/** Avatar illustré stable pour chaque nom (aucune photo réelle n’est associée à une personne). */
function avatarFor(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `/illustrations/avatar-${(h % 6) + 1}.svg`;
}

const prompts = [
  {
    topic: "Formations",
    title: "Un apprentissage qui sert au quotidien.",
    text: "Une compétence découverte, un exercice réalisé, un progrès constaté : chaque expérience mérite d’être écoutée.",
  },
  {
    topic: "Logiciels",
    title: "Des outils qui répondent à un vrai besoin.",
    text: "Votre retour sur l’utilité et la simplicité de nos solutions peut nous aider à les perfectionner.",
  },
  {
    topic: "Projets",
    title: "Des idées transformées en réalisations.",
    text: "Partagez ce que l’accompagnement vous a permis de comprendre, de construire ou d’améliorer.",
  },
] as const;

export function TestimonialsCarousel({ testimonials }: { testimonials: PublishedTestimonial[] }) {
  const locale = useLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const localizedPrompts = locale === "en" ? [{"topic":"Training","title":"Learning that helps every day.","text":"A skill discovered, an exercise completed, progress made: every experience deserves to be heard."},{"topic":"Software","title":"Tools that meet a real need.","text":"Your feedback on the usefulness and simplicity of our solutions can help us improve them."},{"topic":"Projects","title":"Ideas turned into reality.","text":"Share what support helped you understand, build or improve."}] : prompts;
  const hasTestimonials = testimonials.length > 0;
  const cards = hasTestimonials ? testimonials : localizedPrompts;
  const { rootRef, trackRef, active, playing, manualPause, reduceMotion, goTo, onScroll, togglePause, onMouseEnter, onMouseLeave, onFocusCapture, onBlurCapture } = useRotatingGallery(cards.length, 8500);
  return (
    <section className="jp-stories jp-section" aria-labelledby="jp-stories-heading">
      <div className="shell">
        <div className="jp-section-heading jp-stories-heading">
          <div>
            <p className="jp-overline">{tr("Paroles et expériences", "Voices and experiences")}</p>
            <h2 id="jp-stories-heading">{hasTestimonials ? tr("Ce que vous ", "What you ") : tr("Vos expériences ", "Your experiences ")}
              <em>{hasTestimonials ? tr("en dites.", "say about us.") : tr("comptent.", "matter.")}</em></h2>
          </div>
          <p className="jp-section-aside">{hasTestimonials
            ? tr("Des témoignages authentiques publiés avec l’accord de leurs auteurs.", "Authentic testimonials published with their authors’ permission.")
            : tr("Cet espace accueillera des témoignages vérifiés. En attendant, voici les expériences dont nous souhaitons recueillir le récit.", "Verified testimonials will appear here. Meanwhile, here are the experiences we would like to hear about.")}</p>
        </div>
        <div className="jp-auto-gallery jp-story-gallery" ref={rootRef}
          data-paused={!playing} data-reduced-motion={reduceMotion}
          onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}
          onFocusCapture={onFocusCapture} onBlurCapture={onBlurCapture}>
          <div ref={trackRef} onScroll={onScroll} className="jp-stories-track"
            role="region" aria-roledescription={tr("carrousel", "carousel")}
            aria-label={hasTestimonials ? tr("Témoignages JP-Services", "JP-Services testimonials") : tr("Partagez votre expérience JP-Services", "Share your JP-Services experience")}
            aria-live="off">
            {cards.map((item, index) => (
              <article className="jp-story-slide" role="group" aria-roledescription={tr("diapositive", "slide")}
                aria-label={String(index + 1) + tr(" sur ", " of ") + cards.length} key={index}>
                <Image className="jp-story-avatar" src={hasTestimonials ? avatarFor((item as PublishedTestimonial).name) : `/illustrations/avatar-${(index % 6) + 1}.svg`}
                  width={200} height={200} alt="" unoptimized loading="lazy" />
                {hasTestimonials ? (
                  <>
                    <p className="jp-story-topic">{tr("Témoignage", "Testimonial")} {index + 1}</p>
                    <blockquote className="jp-story-quote">« {(item as PublishedTestimonial).quote} »</blockquote>
                    <p className="jp-story-author"><strong>{(item as PublishedTestimonial).name}</strong>
                      {(item as PublishedTestimonial).role ? <span>{(item as PublishedTestimonial).role}</span> : null}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="jp-story-topic">{tr("Vos retours", "Your feedback")} · {(item as {topic:string;title:string;text:string}).topic}</p>
                    <h3>{(item as {topic:string;title:string;text:string}).title}</h3>
                    <p className="jp-story-prompt">{(item as {topic:string;title:string;text:string}).text}</p>
                    <p className="jp-story-note">{tr("Aucune citation fictive n’est publiée.", "No fictional quotes are published.")}</p>
                  </>
                )}
              </article>
            ))}
          </div>
          <div className="jp-story-foot">
            <Link href="/contact?sujet=T%C3%A9moignage%20JP-Services" className="jp-story-share">
              {tr("Partager votre expérience", "Share your experience")} <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
            <div className="jp-story-controls" role="group" aria-label={tr("Navigation des témoignages", "Navigate testimonials")}>
              <span className="jp-story-position">{String(active + 1).padStart(2, "0")} / {String(cards.length).padStart(2, "0")}</span>
              <button type="button" className="jp-gallery-icon" aria-label={tr("Témoignage précédent", "Previous testimonial")} onClick={() => goTo(active - 1)}><ChevronLeft className="size-5" aria-hidden="true" /></button>
              <button type="button" className="jp-gallery-icon" aria-label={manualPause ? tr("Reprendre les témoignages", "Resume testimonials") : tr("Mettre les témoignages en pause", "Pause testimonials")} aria-pressed={manualPause} onClick={togglePause}>
                {manualPause ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
              </button>
              <button type="button" className="jp-gallery-icon" aria-label={tr("Témoignage suivant", "Next testimonial")} onClick={() => goTo(active + 1)}><ChevronRight className="size-5" aria-hidden="true" /></button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

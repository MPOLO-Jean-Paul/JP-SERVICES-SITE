"use client";
import { useLocale } from "next-intl";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MaterialIcon } from "@/components/ui/material-symbol";

const paths = [
  {
    label: "Apprendre",
    title: "Développez vos compétences",
    description: "Explorez les formations et choisissez une compétence à mettre en pratique.",
    href: "/formations",
    action: "Voir les formations",
    icon: "school",
  },
  {
    label: "Utiliser",
    title: "Trouvez les bons outils",
    description: "Découvrez les logiciels et ressources numériques adaptés à votre activité.",
    href: "/logiciels",
    action: "Explorer les logiciels",
    icon: "apps",
  },
  {
    label: "Créer",
    title: "Concrétisez un projet",
    description: "Présentez votre idée et découvrez les solutions et projets de JP-Services.",
    href: "/projets",
    action: "Découvrir les projets",
    icon: "rocket_launch",
  },
] as const;

export function PathFinder() {
  const locale = useLocale();
  const tr = (fr: string, en: string) => locale === "en" ? en : fr;
  const localizedPaths = locale === "en" ? paths.map((p,i)=>({...p,...[{"label":"Learn","title":"Develop your skills","description":"Explore training and choose a skill to put into practice.","action":"View training"},{"label":"Use","title":"Find the right tools","description":"Discover software and digital resources suited to your work.","action":"Explore software"},{"label":"Create","title":"Bring a project to life","description":"Present your idea and discover JP-Services solutions and projects.","action":"Explore projects"}][i]})) : paths;
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => { containerRef.current?.setAttribute("data-hydrated", "true"); }, []);
  const selected = localizedPaths[active]!;
  return (
    <div ref={containerRef} className="jp-path-finder" data-hydrated="false">
      <p className="jp-path-caption">{tr("Je souhaite…", "I want to…")}</p>
      <div className="jp-path-options" role="group" aria-label={tr("Choisir mon objectif", "Choose my goal")}>
        {localizedPaths.map((path, index) => (
          <button
            type="button"
            key={path.label}
            onClick={() => setActive(index)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              const next = (index + (event.key === "ArrowRight" ? 1 : paths.length - 1)) % paths.length;
              setActive(next);
              event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
            }}
            aria-pressed={active === index}
            className="jp-path-option"
            data-testid={`path-choice-${index}`}
          >
            <MaterialIcon name={path.icon} size={18} filled={active === index} />
            <span>{path.label}</span>
          </button>
        ))}
      </div>
      <div className="jp-path-detail" key={active} aria-live="polite">
        <strong>{selected.title}</strong>
        <p>{selected.description}</p>
        <Link href={selected.href} className="jp-path-action">
          {selected.action} <MaterialIcon name="arrow_forward" size={17} />
        </Link>
      </div>
    </div>
  );
}

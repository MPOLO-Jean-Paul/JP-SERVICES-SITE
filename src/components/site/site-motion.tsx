"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Lightweight progressive enhancement: GPU-friendly gestures and subtle
 * on-scroll entrances, with no hidden content when JS is disabled.
 */
export function SiteMotion() {
  const progressRef = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    let frame = 0;
    const progress = progressRef.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const header = document.getElementById("site-header");
    const syncProgress = () => {
      frame = 0;
      // En-tête : plus compact et ombré dès que la page défile.
      header?.toggleAttribute("data-scrolled", window.scrollY > 8);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progress) progress.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0})`;
    };
    const scheduleProgress = () => {
      if (!frame) frame = window.requestAnimationFrame(syncProgress);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (reducedMotion.matches || event.button !== 0 || !(event.target instanceof Element)) return;
      const element = event.target.closest<HTMLElement>(".jp-action, .jp-md3-button, .jp-path-option, .jp-hero-switch, .jp-path-action, .jp-finale-link, .jp-drawer-pref-trigger");
      if (!element || element.matches(":disabled")) return;
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const size = Math.max(rect.width, rect.height) * 1.7;
      const wave = document.createElement("span");
      wave.className = "jp-press-wave";
      wave.setAttribute("aria-hidden", "true");
      wave.style.width = `${size}px`;
      wave.style.height = `${size}px`;
      wave.style.left = `${event.clientX - rect.left - size / 2}px`;
      wave.style.top = `${event.clientY - rect.top - size / 2}px`;
      element.appendChild(wave);
      wave.addEventListener("animationend", () => wave.remove(), { once: true });
    };

    syncProgress();
    window.addEventListener("scroll", scheduleProgress, { passive: true });
    window.addEventListener("resize", scheduleProgress);
    document.addEventListener("pointerdown", onPointerDown, { passive: true });

    // A card or photograph must never be hidden until the user scrolls.
    // Pause decorative loops outside the viewport or while a tab is hidden.
    let observer: IntersectionObserver | undefined;
    const targets = Array.from(document.querySelectorAll<HTMLElement>(
      ".jp-hero-art, .jp-campaign-ticker, .jp-promo-gallery, .jp-story-gallery",
    ));
    const syncVisibility = () => document.documentElement.toggleAttribute("data-motion-paused", document.hidden);
    document.addEventListener("visibilitychange", syncVisibility);
    syncVisibility();
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) entry.target.toggleAttribute("data-motion-offscreen", !entry.isIntersecting);
      });
      targets.forEach(item => observer?.observe(item));
    }
    return () => {
      window.removeEventListener("scroll", scheduleProgress);
      window.removeEventListener("resize", scheduleProgress);
      document.removeEventListener("pointerdown", onPointerDown);
      observer?.disconnect();
      document.removeEventListener("visibilitychange", syncVisibility);
      targets.forEach(item => item.removeAttribute("data-motion-offscreen"));
      document.documentElement.removeAttribute("data-motion-paused");
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pathname]);

  return <div className="jp-scroll-progress" aria-hidden="true"><span ref={progressRef} style={{ transform: "scaleX(0)" }} /></div>;
}

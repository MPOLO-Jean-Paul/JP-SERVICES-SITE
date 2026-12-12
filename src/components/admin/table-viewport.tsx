"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MoveHorizontal } from "lucide-react";

export function TableViewport({ children }: { children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const hint = useId();
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const measure = () => setOverflow(element.scrollWidth > element.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {overflow ? <p id={hint} className="jp-admin-table-hint"><MoveHorizontal aria-hidden className="size-4 shrink-0" /> Faites défiler le tableau pour voir les autres colonnes.</p> : null}
      <div ref={viewport} role="region" aria-label="Tableau de données" aria-describedby={overflow ? hint : undefined}
        tabIndex={overflow ? 0 : undefined} className="jp-admin-table-scroll">
        {children}
      </div>
    </>
  );
}

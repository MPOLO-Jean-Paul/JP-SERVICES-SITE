import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

const control = "jp-pagination-control";

export function Pagination({ page, totalPages, hrefFor }: { page: number; totalPages: number; hrefFor: (p: number) => string }) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1);
  return (
    <nav className="jp-pagination" aria-label="Pagination">
      {page > 1 ? (
        <Link className={control} href={hrefFor(page - 1)} aria-label="Page précédente"><ChevronLeft className="size-4" aria-hidden="true" /></Link>
      ) : (
        <span className={control} aria-hidden="true"><ChevronLeft className="size-4" /></span>
      )}
      {pages.map((p, i) => (
        <span key={p} className="jp-pagination-group">
          {i > 0 && pages[i - 1]! < p - 1 ? <span className="text-muted" aria-hidden="true">…</span> : null}
          {p === page ? <span aria-current="page" className={control}><span className="sr-only">Page </span>{p}</span> : (
            <Link className={control} href={hrefFor(p)} aria-label={`Page ${p}`}>{p}</Link>
          )}
        </span>
      ))}
      {page < totalPages ? (
        <Link className={control} href={hrefFor(page + 1)} aria-label="Page suivante"><ChevronRight className="size-4" aria-hidden="true" /></Link>
      ) : (
        <span className={control} aria-hidden="true"><ChevronRight className="size-4" /></span>
      )}
    </nav>
  );
}

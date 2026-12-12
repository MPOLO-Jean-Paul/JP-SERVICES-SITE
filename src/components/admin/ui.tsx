import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { TableViewport } from "./table-viewport";

export function AdminPage({ title, text, actions, children }: { title: string; text?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="jp-admin-page mx-auto min-w-0 max-w-[1680px] px-4 py-6 sm:px-6 lg:px-8 lg:py-9 xl:px-10">
      <header className="jp-admin-heading flex min-w-0 flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-48">
          <h1 className="h2 break-words">{title}</h1>
          {text ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-copy sm:text-base">{text}</p> : null}
        </div>
        {actions ? <div className="jp-admin-heading-actions flex min-w-0 flex-wrap gap-2">{actions}</div> : null}
      </header>
      <div className="mt-5 min-w-0 space-y-5 sm:mt-6 sm:space-y-6">{children}</div>
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, href, hint }: { icon: LucideIcon; label: string; value: number | string; href?: string; hint?: string }) {
  const body = (<>
    <span className="jp-admin-stat-icon"><Icon aria-hidden className="size-4" /></span>
    <p className="jp-admin-stat-value">{typeof value === "number" ? value.toLocaleString("fr-FR") : value}</p>
    <p className="text-sm font-medium leading-snug text-copy">{label}</p>
    {hint ? <p className="text-xs leading-snug text-muted">{hint}</p> : null}
  </>);
  return href ? <Link href={href} className="jp-admin-stat">{body}</Link> : <div className="jp-admin-stat">{body}</div>;
}

export function Panel({ title, text, actions, children, className }: { title?: string; text?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("jp-admin-panel min-w-0", className)}>
      {title ? <header className="jp-admin-panel-head flex min-w-0 flex-wrap items-start justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1 basis-40">
          <h2 className="font-semibold [overflow-wrap:anywhere]">{title}</h2>
          {text ? <p className="mt-1 text-sm text-copy [overflow-wrap:anywhere]">{text}</p> : null}
        </div>
        {actions}
      </header> : null}
      <div className="min-w-0 p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function DataTable({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: string }) {
  const rows = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  return (
    <TableViewport>
      <table className="table-jp min-w-full">
        <thead><tr>{head.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.length ? rows : <tr><td colSpan={head.length} className="jp-admin-table-empty text-center text-muted">{empty ?? "Aucun élément."}</td></tr>}</tbody>
      </table>
    </TableViewport>
  );
}

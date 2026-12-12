import { requireAdmin } from "@/server/auth/session";
import Link from "next/link";
import { ArrowRight, CalendarCheck, ClipboardList, Download, FolderKanban, GraduationCap, Handshake, LifeBuoy, Mail, MessagesSquare, Plus, Send, Users, Video } from "lucide-react";
import { AdminPage, Panel, StatCard } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { adminStats, recentActivity } from "@/server/services/admin";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const STATUS_LABEL: Record<string, string> = { en_attente: "En attente", valide: "Validé", approuve: "Approuvé", refuse: "Refusé", rejete: "Rejeté", en_cours: "En cours", termine: "Terminé" };
const label = (v: string) => STATUS_LABEL[v] ?? v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export default async function AdminDashboard() {
  await requireAdmin();
  const [s, recent] = await Promise.all([adminStats(), recentActivity()]);
  const todo = [
    { n: s.pendingPlannings, label: s.pendingPlannings > 1 ? "plannings à valider" : "planning à valider", href: "/admin/horaires", Icon: CalendarCheck },
    { n: s.projectsPending, label: s.projectsPending > 1 ? "projets à analyser" : "projet à analyser", href: "/admin/projets", Icon: FolderKanban },
    { n: s.tickets, label: s.tickets > 1 ? "demandes de support" : "demande de support", href: "/admin/support", Icon: LifeBuoy },
    { n: s.partnerships, label: s.partnerships > 1 ? "demandes de partenariat" : "demande de partenariat", href: "/admin/partenariats", Icon: Handshake },
  ].filter((t) => t.n > 0);
  return (
    <AdminPage title="Tableau de bord" actions={<>
      <ButtonLink href="/admin/formations/nouvelle" size="lg"><Plus aria-hidden />Nouvelle formation</ButtonLink>
      <ButtonLink href="/admin/actualites" variant="outline" size="lg">Ajouter une actualité</ButtonLink>
    </>}>
      <Panel title="À traiter">
        {todo.length ? (
          <ul className="grid min-w-0 gap-2 sm:grid-cols-2">{todo.map(({ n, label, href, Icon }) => <li key={href}><Link href={href} className="jp-admin-task"><Icon aria-hidden className="size-4 shrink-0 text-primary" /><span><strong>{n}</strong> {label}</span><ArrowRight aria-hidden className="ml-auto size-4 shrink-0 text-muted" /></Link></li>)}</ul>
        ) : <p className="text-sm text-copy">Aucune demande en attente de traitement.</p>}
      </Panel>
      <section aria-labelledby="admin-indicators">
        <h2 id="admin-indicators" className="mb-3 font-semibold">Indicateurs</h2>
        <div className="jp-admin-stats-grid">
          <StatCard icon={Users} label="Comptes utilisateurs" value={s.users} href="/admin/utilisateurs" hint={s.pendingActivations ? `${s.pendingActivations} en attente d’activation` : undefined} />
          <StatCard icon={GraduationCap} label="Formations publiées" value={s.formations} href="/admin/formations" />
          <StatCard icon={ClipboardList} label="Inscriptions aux formations" value={s.enrollments} />
          <StatCard icon={Video} label="Sessions en ligne à venir" value={s.live} href="/admin/live" />
          <StatCard icon={Download} label="Logiciels" value={s.logiciels} href="/admin/logiciels" />
          <StatCard icon={MessagesSquare} label="Publications du forum" value={s.posts} href="/admin/forum" />
          <StatCard icon={Send} label="Messages reçus" value={s.messages} href="/admin/messages" />
          <StatCard icon={Mail} label="Abonnés newsletter" value={s.newsletter} href="/admin/newsletter" />
        </div>
      </section>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:gap-6">
        <Panel title="Derniers inscrits" actions={<Link href="/admin/utilisateurs" className="text-sm font-semibold text-primary">Tout voir</Link>}>
          <ul className="divide-y">{recent.users.map((u) => {
            const name = `${u.prenom} ${u.nom}`.trim();
            return <li key={u.id} className="jp-admin-activity-row"><div><strong>{name || u.email}</strong>{name ? <p className="text-xs text-muted">{u.email}</p> : null}</div><span className="text-xs text-muted">{formatDateTime(u.date)}</span></li>;
          })}{!recent.users.length ? <li className="py-4 text-sm text-muted">Aucun compte.</li> : null}</ul>
        </Panel>
        <Panel title="Demandes de planning" actions={<Link href="/admin/horaires" className="text-sm font-semibold text-primary">Gérer</Link>}>
          <ul className="divide-y">{recent.plannings.map((p) => <li key={p.id} className="jp-admin-activity-row"><div><strong>{p.formation}</strong><p className="text-xs text-muted">{p.user}</p></div><Badge tone={p.statut === "valide" ? "success" : p.statut === "refuse" ? "danger" : "warning"}>{label(p.statut)}</Badge></li>)}{!recent.plannings.length ? <li className="py-4 text-sm text-muted">Aucune demande.</li> : null}</ul>
        </Panel>
        <Panel title="Derniers messages" actions={<Link href="/admin/messages" className="text-sm font-semibold text-primary">Boîte de réception</Link>}>
          <ul className="divide-y">{recent.messages.map((m) => <li key={m.id} className="jp-admin-activity-row"><Link href={`/admin/messages?id=${m.id}`} className="min-w-0 py-1 hover:text-primary"><strong>{m.sujet}</strong><span className="block text-xs text-muted">{m.nom} · {formatDateTime(m.date)}</span></Link></li>)}{!recent.messages.length ? <li className="py-4 text-sm text-muted">Aucun message.</li> : null}</ul>
        </Panel>
        <Panel title="Derniers projets" actions={<Link href="/admin/projets" className="text-sm font-semibold text-primary">Analyser</Link>}>
          <ul className="divide-y">{recent.projects.map((p) => <li key={p.id} className="jp-admin-activity-row"><span className="font-medium">{p.titre}</span><Badge tone={["valide", "approuve"].includes(p.statut) ? "success" : p.statut === "en_attente" ? "warning" : "danger"}>{label(p.statut)}</Badge></li>)}{!recent.projects.length ? <li className="py-4 text-sm text-muted">Aucun projet.</li> : null}</ul>
        </Panel>
      </div>
    </AdminPage>
  );
}

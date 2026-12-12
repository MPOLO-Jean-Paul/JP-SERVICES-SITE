import { requireAdmin } from "@/server/auth/session";
import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowLeft, ChevronRight, Mail } from "lucide-react";
import { AdminPage, Panel } from "@/components/admin/ui";
import { ResourceForm } from "@/components/admin/resource-form";
import { DeleteButton } from "@/components/forum/delete-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { db, schema } from "@/server/db";
import { deleteMessageAction, replyMessageAction, retryContactNotificationAction } from "@/server/actions/admin/content";
import { mailDeliveryConfigured } from "@/server/mail/mailer";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Messages" };

const notificationLabels = {
  unknown: "Historique indisponible",
  pending: "À envoyer",
  sending: "En cours ou en attente de confirmation",
  sent: "Envoyée",
  failed: "Échec de l’envoi",
  uncertain: "Envoi non confirmé",
} satisfies Record<typeof schema.messages.$inferSelect.notificationState, string>;

const notificationTones = {
  unknown: "neutral", pending: "warning", sending: "warning", sent: "success", failed: "danger", uncertain: "warning",
} as const satisfies Record<keyof typeof notificationLabels, string>;

export default async function MessagesAdminPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const rows = await db.select().from(schema.messages).orderBy(desc(schema.messages.dateEnvoi)).limit(200);
  const explicit = sp.id !== undefined;
  const requestedId = typeof sp.id === "string" && /^\d+$/.test(sp.id) ? Number(sp.id) : 0;
  const selected = !explicit ? rows[0] : requestedId > 0 && requestedId <= 2_147_483_647
    ? rows.find(row => row.id === requestedId) ?? (await db.select().from(schema.messages).where(eq(schema.messages.id, requestedId)).limit(1))[0]
    : undefined;
  const canRetry = selected?.notificationState === "pending" || selected?.notificationState === "failed";
  const view = explicit && selected ? "detail" : "list";
  const mailConfigured = mailDeliveryConfigured();
  return (
    <AdminPage title="Messages" text="Messages reçus depuis le formulaire de contact.">
      {explicit && !selected ? <p role="status" className="text-sm text-copy">Ce message est introuvable. Vous pouvez ouvrir un autre message dans la boîte de réception.</p> : null}
      {rows.length || selected ? (
        <div className="jp-admin-inbox">
          <div id="liste-messages" className="jp-admin-inbox-list" data-view={view} tabIndex={-1}>
            <Panel title="Boîte de réception">
              <ul className="divide-y">
                {rows.map((m) => (
                  <li key={m.id}>
                    <Link href={`/admin/messages?id=${m.id}#message-ouvert`} className="jp-admin-inbox-link" aria-current={explicit && selected?.id === m.id ? "true" : undefined}>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{m.sujet}</span>
                        <span className="block text-xs text-muted">{m.nom} · {formatDateTime(m.dateEnvoi).split(" à ")[0]}</span>
                        {notificationTones[m.notificationState] === "danger" || notificationTones[m.notificationState] === "warning" ? (
                          <Badge className="mt-1" tone={notificationTones[m.notificationState]}>{notificationLabels[m.notificationState]}</Badge>
                        ) : null}
                      </span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
          {selected ? (
            <div id="message-ouvert" tabIndex={-1} className="jp-admin-inbox-detail min-w-0 space-y-4" data-view={view}>
              <Link href="/admin/messages#liste-messages" className="jp-admin-inbox-back"><ArrowLeft aria-hidden className="size-4 shrink-0" />Tous les messages</Link>
              <Panel title={selected.sujet} text={`${selected.nom} · ${selected.email} · ${formatDateTime(selected.dateEnvoi)}`} actions={<DeleteButton action={deleteMessageAction.bind(null, selected.id)} title="Supprimer ce message ?" />}>
                <p className="whitespace-pre-wrap text-copy [overflow-wrap:anywhere]">{selected.message}</p>
              </Panel>
              <Panel title="Notification e-mail" actions={<Badge tone={notificationTones[selected.notificationState]}>{notificationLabels[selected.notificationState]}</Badge>}>
                {selected.notificationAttemptAt ? <p className="text-sm text-muted">Dernière tentative · {formatDateTime(selected.notificationAttemptAt)}</p> : null}
                {canRetry && mailConfigured ? <ResourceForm key={selected.id} action={retryContactNotificationAction.bind(null, selected.id)} fields={[]} submitLabel="Relancer la notification" /> : null}
                {canRetry && !mailConfigured ? <p className="mt-2 text-sm text-copy">Configurez la messagerie pour relancer la notification. <Link href="/admin/sante" className="font-semibold text-primary hover:underline">Voir le diagnostic</Link></p> : null}
                {selected.notificationState === "uncertain" || selected.notificationState === "sending"
                  ? <p className="mt-2 text-sm text-muted">Consultez l’historique chez votre fournisseur de messagerie avant tout nouvel envoi.</p> : null}
              </Panel>
              <Panel title="Répondre">
                {mailConfigured ? <ResourceForm key={selected.id} action={replyMessageAction} resetOnSuccess submitLabel="Envoyer la réponse" fields={[
                  { name: "to", label: "Destinataire", type: "email", required: true, value: selected.email, half: true },
                  { name: "subject", label: "Objet", value: `Re : ${selected.sujet}`, half: true },
                  { name: "body", label: "Message", type: "textarea", rows: 8, required: true, value: `Bonjour ${selected.nom},\n\n\n\nCordialement,\nL’équipe JP-Services` },
                ]} /> : <p className="text-sm text-copy">La messagerie doit être configurée pour répondre depuis la console. <Link href="/admin/sante" className="font-semibold text-primary hover:underline">Voir le diagnostic</Link></p>}
              </Panel>
            </div>
          ) : null}
        </div>
      ) : <EmptyState icon={Mail} title="Boîte de réception vide" text="Les messages envoyés depuis la page Contact apparaîtront ici." />}
    </AdminPage>
  );
}

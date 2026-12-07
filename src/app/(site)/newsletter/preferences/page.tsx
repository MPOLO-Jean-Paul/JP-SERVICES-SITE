import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { MailCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/site/page-header";
import { Alert } from "@/components/ui/alert";
import { db, schema } from "@/server/db";
import { newsletterToken } from "@/server/actions/newsletter";
import { PrefsForm } from "./prefs-form";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("newsletterPreferences");
  return { title: t("title"), robots: { index: false } };
}

export default async function PrefsPage({ searchParams }: { searchParams: Promise<{ email?: string; t?: string }> }) {
  const [sp, t] = await Promise.all([searchParams, getTranslations("newsletterPreferences")]);
  const email = (sp.email ?? "").toLowerCase().trim();
  const valid = Boolean(email) && sp.t === (await newsletterToken(email));
  const sub = valid ? (await db.select().from(schema.newsletterSubscribers).where(eq(schema.newsletterSubscribers.email, email)).limit(1))[0] : undefined;
  return (
    <>
      <PageHeader className="jp-page-heading-compact" title={t("title")} icon={MailCheck} text={t("description")} />
      <section className="jp-interior-section">
        <div className="shell-narrow">
          {valid ? (
            <div className="card jp-interior-card p-5 sm:p-8">
              <p className="text-sm text-copy [overflow-wrap:anywhere]">
                {t.rich("current", {
                  address: email,
                  status: sub?.statut === "desinscrit" ? t("unsubscribedStatus") : "",
                  email: text => <strong className="text-ink">{text}</strong>,
                })}
              </p>
              <div className="mt-6"><PrefsForm key={email} email={email} token={sp.t ?? ""} themes={sub?.themes.split(",").filter(Boolean)} /></div>
            </div>
          ) : (
            <Alert tone="danger" title={t("invalidTitle")}>
              {t.rich("invalidLink", { subscribe: text => <a href="#newsletter" className="font-semibold underline underline-offset-4">{text}</a> })}
            </Alert>
          )}
        </div>
      </section>
    </>
  );
}

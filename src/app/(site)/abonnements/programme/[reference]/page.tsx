import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { requireUser } from "@/server/auth/session";
import { PROGRAMME_REF_PATTERN, resolveProgrammeReference } from "@/server/auth/programme-reference";
import { ProgrammeContent } from "../../../formations/[id]/programme/programme-content";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mon programme", robots: { index: false, follow: false, noarchive: true } };

export default async function PrivateProgrammePage({ params, searchParams }: { params: Promise<{ reference: string }>; searchParams: Promise<Record<string,string|undefined>> }) {
  const [{reference},sp] = await Promise.all([params,searchParams]);
  if (!PROGRAMME_REF_PATTERN.test(reference)) notFound();
  const user = await requireUser("/abonnements/programme/" + reference);
  // Only consider enrollments owned by the authenticated user. Never resolve a
  // global reference or grant access solely because the URL is known.
  const owned = await db.select({formationId:schema.inscriptions.formationId}).from(schema.inscriptions)
    .where(eq(schema.inscriptions.userId,user.id));
  const formationId = resolveProgrammeReference(reference,user.id,owned.map(row=>row.formationId));
  if (formationId === undefined) notFound();
  return <ProgrammeContent formationId={formationId} user={user} sp={sp} requireEnrollment />;
}

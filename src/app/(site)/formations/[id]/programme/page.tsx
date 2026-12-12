import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { requireUser } from "@/server/auth/session";
import { programmePath } from "@/server/auth/programme-reference";
import { ProgrammeContent } from "./programme-content";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mon programme", robots: { index: false, follow: false } };

export default async function ProgrammePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string,string|undefined>> }) {
  const [{id}, sp] = await Promise.all([params, searchParams]);
  const formationId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(formationId) || formationId <= 0 || formationId > 2147483647) notFound();
  const user = await requireUser(`/formations/${formationId}/programme`);
  const enrolled = await db.select({id:schema.inscriptions.id}).from(schema.inscriptions)
    .where(and(eq(schema.inscriptions.userId,user.id),eq(schema.inscriptions.formationId,formationId))).limit(1);
  if (enrolled.length) redirect(programmePath(user.id,formationId) + (sp.envoye === "1" ? "?envoye=1" : ""));
  return <ProgrammeContent formationId={formationId} user={user} sp={sp} />;
}

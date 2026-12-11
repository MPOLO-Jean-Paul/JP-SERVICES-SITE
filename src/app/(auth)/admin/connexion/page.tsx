import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Connexion", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// L'ancienne adresse reste utilisable, mais le formulaire est unique.
export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ actif?: string }> }) {
  const params = await searchParams;
  redirect(params.actif === "1" ? "/connexion?actif=1" : "/connexion");
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { Alert } from "@/components/ui/alert";
import { adminRequestAllowed, getCurrentUser } from "@/server/auth/session";
import { LoginForm } from "../../connexion/login-form";

export const metadata: Metadata = { title: "Connexion administrateur", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ actif?: string }> }) {
  if (!await adminRequestAllowed()) notFound();
  const [t, user, params] = await Promise.all([getTranslations("auth.admin"), getCurrentUser(), searchParams]);
  if (user?.isAdmin) redirect("/admin");

  return (
    <AuthCard title={t("loginTitle")} intro={t("loginIntro")}
      footer={<Link href="/admin/initialisation" className="font-semibold text-primary hover:underline">{t("setupLink")}</Link>}>
      {params.actif === "1" ? <Alert tone="success" className="mb-5">{t("activated")}</Alert> : null}
      <LoginForm redirectTo="/admin" admin />
    </AuthCard>
  );
}

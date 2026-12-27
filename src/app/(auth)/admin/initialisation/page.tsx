import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminRequestAllowed } from "@/server/auth/session";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { Alert } from "@/components/ui/alert";
import { readAdminGrant } from "@/server/auth/admin-access";
import { AdminAccessForm } from "./setup-form";

export const metadata: Metadata = { title: "Activation administrateur", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminSetupPage() {
  if (!await adminRequestAllowed()) notFound();
  const t = await getTranslations("auth.admin");
  return (
    <AuthCard title={t("setupTitle")} intro={t("setupIntro")}
      footer={<Link href="/admin/connexion" className="font-semibold text-primary hover:underline">{t("loginTitle")}</Link>}>
      {readAdminGrant() ? <AdminAccessForm /> : <Alert tone="info">{t("unavailable")}</Alert>}
    </AuthCard>
  );
}

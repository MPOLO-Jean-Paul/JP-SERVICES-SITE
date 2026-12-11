import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { Alert } from "@/components/ui/alert";
import { readAdminGrant } from "@/server/auth/admin-access";
import { AdminAccessForm } from "./setup-form";

export const metadata: Metadata = { title: "Activation administrateur", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminSetupPage() {
  const [t, auth] = await Promise.all([getTranslations("auth.admin"), getTranslations("auth")]);
  return (
    <AuthCard title={t("setupTitle")} intro={t("setupIntro")}
      footer={<Link href="/connexion" className="font-semibold text-primary hover:underline">{auth("loginButton")}</Link>}>
      {readAdminGrant() ? <AdminAccessForm /> : <Alert tone="info">{t("unavailable")}</Alert>}
    </AuthCard>
  );
}

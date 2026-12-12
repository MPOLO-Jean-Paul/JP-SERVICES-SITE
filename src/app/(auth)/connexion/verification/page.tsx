import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { adminMfaScreen } from "@/server/auth/admin-mfa";
import { FactorForm } from "./factor-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vérification de sécurité", robots: { index: false, follow: false } };

export default async function AdminFactorPage() {
  const screen = await adminMfaScreen().catch(() => null);
  if (!screen) redirect("/connexion?verification=expiree");
  const t = await getTranslations("auth.mfa");
  const heading = screen.mode === "verify" ? "verifyTitle" : "enrollTitle";
  const intro = screen.mode === "authorize" ? "authorizeIntro" : screen.mode === "enroll" ? "enrollIntro" : "verifyIntro";

  return (
    <AuthCard title={t(heading)} intro={t(intro)} footer={
      <Link href="/connexion?verification=reprendre" className="font-semibold text-primary hover:underline">{t("back")}</Link>
    }>
      {screen.mode === "enroll" && (
        <div className="mb-5 space-y-4 rounded-lg border p-4 text-sm">
          <div>
            <p className="font-semibold">{t("manualKey")}</p>
            <code className="block break-all">{screen.secret}</code>
          </div>
          <div>
            <p className="font-semibold">{t("backupTitle")}</p>
            <p className="mb-2">{t("backupHint")}</p>
            <ul className="grid gap-1 font-mono sm:grid-cols-2">
              {screen.backupCodes.map((code) => <li className="break-all" key={code}>{code}</li>)}
            </ul>
          </div>
        </div>
      )}
      <FactorForm key={screen.mode} mode={screen.mode} />
    </AuthCard>
  );
}

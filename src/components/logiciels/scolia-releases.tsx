import Image from "next/image";
import { AppTile } from "@/components/visuals/cover";

const androidHash = "5499f185a6e766c65afaaa4219055a4d326dbc44e717f9a0c258546dba0ac871";

// Exact binaries checked by CI run 48572861958 on 2026-12-10.
// Windows 1.3.23: SHA256 and version match, but Authenticode reports NotSigned.
// Android 1.3.25: SHA256, package/version, apksigner and historical certificate match.
// Do not add a new direct file URL without independently verifying the exact asset.
export function ScoliaReleases({ locale, iconSrc }: { locale: string; iconSrc: string }) {
  const en = locale === "en";
  return <section id="scolia-releases" data-testid="scolia-releases" className="section">
    <div className="shell">
      <div className="flex items-center gap-4">
        {iconSrc ? (
          <Image src={iconSrc} width={64} height={64} alt="" unoptimized className="size-14 shrink-0 rounded-xl object-contain sm:size-16" />
        ) : <AppTile name="SCOLIA Pro" className="size-14 sm:size-16" />}
        <div className="min-w-0">
          <h2 className="h2">SCOLIA Pro — {en ? "Official releases" : "Versions officielles"}</h2>
          <p className="mt-3 text-copy">{en ? "Windows and Android follow separate release channels." : "Windows et Android suivent des canaux de publication distincts."}</p>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <article className="card p-5" data-testid="scolia-windows">
          <h3 className="h3">Windows (x64)</h3>
          <p className="mt-2 font-semibold">v1.3.23 · EXE</p>
          <p className="mt-2 text-sm text-copy">{en ? "Version and SHA-256 confirmed. The installer is not signed; direct download is unavailable." : "Version et SHA-256 confirmés. Installateur non signé ; téléchargement direct indisponible."}</p>
        </article>
        <article className="card p-5" data-testid="scolia-android">
          <h3 className="h3">Android</h3>
          <p className="mt-2 font-semibold">v1.3.25 · APK</p>
          <p className="mt-2 text-sm text-copy">{en ? "Package, version, SHA-256 and historical signing certificate verified." : "Paquet, version, SHA-256 et certificat historique de signature vérifiés."}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a className="jp-action jp-action-primary" href="/telecharger/scolia-pro-android.apk">{en ? "Download verified APK" : "Télécharger l’APK vérifié"}</a>
          </div>
          <details className="mt-3 text-xs text-muted"><summary>SHA-256</summary><code className="block break-all pt-2">{androidHash}</code></details>
        </article>
      </div>
    </div>
  </section>;
}

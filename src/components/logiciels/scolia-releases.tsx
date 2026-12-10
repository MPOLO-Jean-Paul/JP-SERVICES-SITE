const androidSource = "https://github.com/MPOLO-Jean-Paul/SCOLIA/releases/tag/scolia-pro-v1.3.25";
const windowsSource = "https://github.com/MPOLO-Jean-Paul/SCOLIA/releases/tag/scolia-pro-v1.3.23";
const androidFile = "https://github.com/MPOLO-Jean-Paul/SCOLIA/releases/download/scolia-pro-v1.3.25/SCOLIA_Pro_1.3.25_Android.apk";
const androidHash = "5499f185a6e766c65afaaa4219055a4d326dbc44e717f9a0c258546dba0ac871";

// Exact binaries checked by CI run 48572861958 on 2026-12-10.
// Windows 1.3.23: SHA256 and version match, but Authenticode reports NotSigned.
// Android 1.3.25: SHA256, package/version, apksigner and historical certificate match.
// Do not add a new direct file URL without independently verifying the exact asset.
export function ScoliaReleases({ locale }: { locale: string }) {
  const en = locale === "en";
  return <section id="scolia-releases" data-testid="scolia-releases" className="section">
    <div className="shell">
      <h2 className="h2">SCOLIA Pro — {en ? "Official releases" : "Versions officielles"}</h2>
      <p className="mt-3 text-copy">{en ? "Windows and Android follow separate release channels." : "Windows et Android suivent des canaux de publication distincts."}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <article className="card p-5" data-testid="scolia-windows">
          <h3 className="h3">Windows (x64)</h3>
          <p className="mt-2 font-semibold">v1.3.23 · EXE</p>
          <p className="mt-2 text-sm text-copy">{en ? "Version and SHA-256 confirmed. The installer is not signed; direct download is unavailable." : "Version et SHA-256 confirmés. Installateur non signé ; téléchargement direct indisponible."}</p>
          <a className="jp-inline-link mt-4 inline-flex" href={windowsSource} target="_blank" rel="noopener noreferrer">{en ? "Source: GitHub release notes" : "Source : notes de publication GitHub"}</a>
        </article>
        <article className="card p-5" data-testid="scolia-android">
          <h3 className="h3">Android</h3>
          <p className="mt-2 font-semibold">v1.3.25 · APK</p>
          <p className="mt-2 text-sm text-copy">{en ? "Package, version, SHA-256 and historical signing certificate verified." : "Paquet, version, SHA-256 et certificat historique de signature vérifiés."}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a className="jp-action jp-action-primary" href={androidFile}>{en ? "Download verified APK" : "Télécharger l’APK vérifié"}</a>
            <a className="jp-inline-link" href={androidSource} target="_blank" rel="noopener noreferrer">{en ? "Source: GitHub release notes" : "Source : notes de publication GitHub"}</a>
          </div>
          <details className="mt-3 text-xs text-muted"><summary>SHA-256</summary><code className="block break-all pt-2">{androidHash}</code></details>
        </article>
      </div>
    </div>
  </section>;
}

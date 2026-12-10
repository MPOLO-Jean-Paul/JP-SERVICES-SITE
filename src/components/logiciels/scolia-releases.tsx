const releases = [
  { platform: "Windows (x64)", version: "1.3.23", format: "EXE", source: "https://github.com/MPOLO-Jean-Paul/SCOLIA/releases/tag/scolia-pro-v1.3.23" },
  { platform: "Android", version: "1.3.25", format: "APK", source: "https://github.com/MPOLO-Jean-Paul/SCOLIA/releases/tag/scolia-pro-v1.3.25" },
] as const;

// Release metadata is confirmed; binary signature and integrity validation is a separate gate.
export function ScoliaReleases({ locale }: { locale: string }) {
  const en = locale === "en";
  return <section id="scolia-releases" data-testid="scolia-releases" className="section">
    <div className="shell">
      <h2 className="h2">SCOLIA Pro — {en ? "Official releases" : "Versions officielles"}</h2>
      <p className="mt-3 text-copy">{en ? "Windows and Android follow separate release channels." : "Windows et Android suivent des canaux de publication distincts."}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {releases.map(r => <article key={r.platform} className="card p-5">
          <h3 className="h3">{r.platform}</h3>
          <p className="mt-2 font-semibold">v{r.version} · {r.format}</p>
          <p className="mt-2 text-sm text-copy">{en ? "Installer listed by the publisher; independent signature and integrity checks pending." : "Installateur répertorié par l’éditeur ; contrôle indépendant de la signature et de l’intégrité en attente."}</p>
          <a className="jp-inline-link mt-4 inline-flex" href={r.source} target="_blank" rel="noopener noreferrer">{en ? "Source: GitHub release notes" : "Source : notes de publication GitHub"}</a>
        </article>)}
      </div>
    </div>
  </section>;
}

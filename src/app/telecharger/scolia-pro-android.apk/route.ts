// Android 1.3.25 APK verified by the release workflow.
const assetUrl = "https://github.com/MPOLO-Jean-Paul/SCOLIA/releases/download/scolia-pro-v1.3.25/SCOLIA_Pro_1.3.25_Android.apk";
const assetSize = 130_449_050;

export const dynamic = "force-dynamic";

function rangeNotSatisfiable() {
  return new Response(null, {
    status: 416,
    headers: { "Content-Range": `bytes */${assetSize}` },
  });
}

async function download(request: Request) {
  const range = request.headers.get("range");
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return rangeNotSatisfiable();

  try {
    const options = { method: request.method, cache: "no-store" as const, signal: request.signal };
    const asset = await fetch(assetUrl, {
      ...options,
      redirect: "manual",
    });
    const location = asset.headers.get("location");
    if (asset.status !== 302 || !location) throw new Error("Lien de téléchargement indisponible.");
    const url = new URL(location);
    if (url.origin !== "https://release-assets.githubusercontent.com") throw new Error("Origine de téléchargement invalide.");

    const file = await fetch(url, {
      ...options,
      headers: range ? { Range: range } : undefined,
      redirect: "error",
    });
    if (file.status === 416) return rangeNotSatisfiable();

    const length = Number(file.headers.get("content-length"));
    const contentRange = file.headers.get("content-range");
    const complete = file.status === 200 && length === assetSize;
    const partial = file.status === 206 && length > 0 && length <= assetSize
      && contentRange?.endsWith(`/${assetSize}`);
    if (!complete && !partial) {
      await file.body?.cancel();
      throw new Error("Fichier de téléchargement invalide.");
    }

    return new Response(file.body, {
      status: file.status,
      headers: {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": 'attachment; filename="SCOLIA_Pro_1.3.25_Android.apk"',
        "Content-Length": String(length),
        "Accept-Ranges": "bytes",
        ...(partial && contentRange ? { "Content-Range": contentRange } : {}),
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Le téléchargement est temporairement indisponible.", {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export const GET = download;
export const HEAD = download;

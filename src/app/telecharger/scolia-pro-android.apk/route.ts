import { SCOLIA_ANDROID_RELEASE } from "@/lib/scolia-release";

export const dynamic = "force-dynamic";

// Keep the site download address stable. GitHub serves the verified immutable APK;
// do not relay 125 MiB through the free website service for each download.
function download() {
  return new Response(null, {
    status: 307,
    headers: {
      Location: SCOLIA_ANDROID_RELEASE.url,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const GET = download;
export const HEAD = download;

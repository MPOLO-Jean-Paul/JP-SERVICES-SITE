import { NextRequest, NextResponse } from "next/server";

// Le test CSP compare cette empreinte à la feuille injectée par Sonner.
const sonnerStyleHash = "'sha256-StEaX+se6YS7pqjzrzMIA0KaX9zF/8zAhvQXZAe5epY='";

function policy(nonce: string) {
  const google = "https://accounts.google.com/gsi/";
  const jitsi = "https://meet.jit.si";
  const oneSignal = "https://cdn.onesignal.com/sdks/web/";
  const push = process.env.JP_PUSH_ENABLED === "1" && process.env.JP_PUSH_APP_ID ? oneSignal : "";
  const images = ["https://lh3.googleusercontent.com"];
  try {
    if (process.env.S3_PUBLIC_URL) images.push(new URL(process.env.S3_PUBLIC_URL).origin);
  } catch {
    // Une URL mal configurée ne doit pas élargir la politique.
  }
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' ${google}client ${jitsi}/external_api.js ${push}`.trim(),
    "script-src-attr 'none'",
    `style-src 'self' 'nonce-${nonce}' ${sonnerStyleHash} ${google}style`,
    "style-src-attr 'unsafe-inline'",
    "font-src 'self'",
    `img-src 'self' data: blob: ${images.join(" ")}`,
    "media-src 'self' blob:",
    `connect-src 'self' ${google} ${jitsi}${push ? " https://api.onesignal.com https://onesignal.com" : ""}`,
    `frame-src ${google} ${jitsi}`,
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}

function restrictedImage(request: NextRequest) {
  const value = request.nextUrl.searchParams.get("url");
  if (!value) return false;
  try {
    const url = new URL(value, request.nextUrl.origin);
    const path = new URL(decodeURIComponent(url.pathname).replace(/\\/g, "/"), request.nextUrl.origin).pathname;
    return /^\/(?:api\/(?:admin\/)?campaigns\/image|uploads\/(?:campagnes|private))(?:\/|$)/i.test(path);
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/_next/image") {
    if (restrictedImage(request)) {
      return new NextResponse("Introuvable", { status: 404, headers: { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store" } });
    }
    return NextResponse.next();
  }
  if (process.env.JP_CSP_REPORT_ONLY !== "1") return NextResponse.next();

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = policy(nonce);
  const requestHeaders = new Headers(request.headers);
  // Next.js extrait le nonce de cet en-tête interne pendant le rendu dynamique.
  requestHeaders.set("Content-Security-Policy", csp);
  requestHeaders.set("x-nonce", nonce);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy-Report-Only", csp);
  return response;
}

export const config = {
  matcher: [
    "/_next/image",
    "/((?!api/|_next/|uploads/|telecharger/|images/|icons/|brand/|illustrations/|push/|.*\\.[^/]+$).*)",
  ],
};

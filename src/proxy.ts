import { NextRequest, NextResponse } from "next/server";
import { API_ORIGIN, PUBLIC_ORIGIN, hostBoundary, isolationEnabled, requestBudgets, surfaceOf, trustedVisitorIp } from "@/server/security/host-policy";
import { adminAccessSubject } from "@/server/security/access-token";
import { publicAssetAllowed } from "@/server/security/public-asset-policy";
import { rateLimitResult } from "@/server/security/rate-limit";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
const error = (status: number, seconds?: number) => new NextResponse(status === 429 ? "Trop de requêtes. Réessayez plus tard." : status === 503 ? "Service temporairement indisponible." : "Introuvable", { status, headers: { ...privateHeaders, ...(seconds ? { "Retry-After": String(seconds) } : {}) } });
export async function proxy(request: NextRequest) {
  if (!isolationEnabled()) return NextResponse.next();
  const boundary = hostBoundary(request.headers, request.nextUrl.pathname, request.method, request.nextUrl.search);
  if (boundary.kind === "deny") return error(boundary.status);
  if (boundary.kind === "redirect") {
    // Access must also protect the root and public redirects on the admin origin.
    if (surfaceOf(request.headers) === "admin" && !await adminAccessSubject(request.headers)) return error(404);
    const redirect = NextResponse.redirect(boundary.target, 307);
    redirect.headers.set("Cache-Control", "no-store");
    return redirect;
  }
  const { surface, path } = boundary;
  if (path.startsWith("/_next/static/") && (path.endsWith(".map") || (surface === "public" && !publicAssetAllowed(path)))) return error(404);
  if ((surface === "admin" || surface === "api") && path === "/robots.txt") return new NextResponse("User-agent: *\nDisallow: /\n", {headers: { ...privateHeaders, "Content-Type": "text/plain; charset=utf-8" }});
  if (surface === "admin" && !await adminAccessSubject(request.headers)) return error(404);
  const origin = request.headers.get("origin");
  if (surface === "api" && origin && origin !== PUBLIC_ORIGIN && origin !== API_ORIGIN) return error(403);
  const ip = trustedVisitorIp(request.headers);
  for (const budget of requestBudgets(surface, path, request.method)) {
    const result = await rateLimitResult(`edge:${budget.key}:${ip}`, budget.limit, budget.seconds);
    if (result !== "allowed") return error(result === "blocked" ? 429 : 503, result === "blocked" ? budget.seconds : 15);
  }
  if (surface === "api" && request.method === "OPTIONS") return new NextResponse(null, { status: 204, headers: { ...privateHeaders, "Access-Control-Allow-Origin": PUBLIC_ORIGIN, "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS", "Vary": "Origin" } });
  const response = NextResponse.next();
  if (surface === "admin" || surface === "api") for (const [key, value] of Object.entries(privateHeaders)) response.headers.set(key,value);
  if (surface === "admin") {
    // Dedicated admin origin needs no Google or Jitsi scripts. Allow Next inline bootstrap/style
    // while blocking all third-party script sources; existing public CSP remains unchanged.
    response.headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; frame-src 'none'");
    response.headers.set("X-Frame-Options", "DENY");
  }
  if (surface === "api" && origin === PUBLIC_ORIGIN) {response.headers.set("Access-Control-Allow-Origin", PUBLIC_ORIGIN); response.headers.set("Vary", "Origin");}
  return response;
}
// All paths, including assets, must pass the origin proof; static paths skip DB budgets above.
export const config = { matcher: ["/:path*"] };

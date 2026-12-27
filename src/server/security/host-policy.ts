import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

// Exact names only. No user supplied destination, wildcard or forwarded-host trust.
export const PUBLIC_ORIGIN = "https://jp-services.org";
export const ADMIN_ORIGIN = "https://admin.jp-services.org";
export const API_ORIGIN = "https://api-web.jp-services.org";
const SEO_ORIGIN = "jp-services-official-free.onrender.com";
export const EDGE_HEADER = "x-jp-origin-proof";
const PROXY_HEADER = "x-jp-proxy-proof";
const PROXY_HOST_HEADER = "x-jp-proxy-host";
const PROXY_IP_HEADER = "x-jp-proxy-ip";
function hasProxyProof(headers: HeaderReader) {
  return headers.get("host")?.toLowerCase() === SEO_ORIGIN && process.env.JP_PROXY_ORIGIN_SECRET !== process.env.JP_EDGE_ORIGIN_SECRET && isEdgeProof(process.env.JP_PROXY_ORIGIN_SECRET, headers.get(PROXY_HEADER));
}
export type Surface = "public" | "www" | "admin" | "api" | "seo" | "unknown";
export type HeaderReader = Pick<Headers, "get">;

export function isolationEnabled() { return process.env.JP_HOST_ISOLATION === "1"; }
export function publicHref(path: string) {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) throw new Error("Invalid public path");
  return isolationEnabled() ? PUBLIC_ORIGIN + path : path;
}
export function adminUrl(path: string) {
  if (!path.startsWith("/admin") || path.startsWith("//")) throw new Error("Invalid admin path");
  return (isolationEnabled() ? ADMIN_ORIGIN : (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")) + path;
}
export function surfaceOf(headers: HeaderReader): Surface {
  const host = headers.get("host")?.toLowerCase();
  if (host === SEO_ORIGIN && hasProxyProof(headers)) {
    switch (headers.get(PROXY_HOST_HEADER)) {
      case "admin.jp-services.org": return "admin";
      case "api-web.jp-services.org": return "api";
      default: return "unknown";
    }
  }
  switch (host) {
    case "jp-services.org": return "public";
    case "www.jp-services.org": return "www";
    case "admin.jp-services.org": return "admin";
    // api.jp-services.org is reserved for the independent SCOLIA service.
    case "api-web.jp-services.org": return "api";
    case SEO_ORIGIN: return "seo";
    default: return "unknown";
  }
}
export function isEdgeProof(secret: string | undefined, proof: string | null) {
  if (!secret || !/^[A-Za-z0-9_\-]{43,128}$/.test(secret) || !proof || proof.length !== secret.length) return false;
  const actual = Buffer.from(proof), expected = Buffer.from(secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export function hasOriginProof(headers: HeaderReader) {
  return hasProxyProof(headers) || isEdgeProof(process.env.JP_EDGE_ORIGIN_SECRET, headers.get(EDGE_HEADER));
}
export function trustedVisitorIp(headers: HeaderReader) {
  // The static header is overwritten (not appended) by Cloudflare, on these exact hosts.
  // Never take a user-controlled first entry from X-Forwarded-For.
  if (!hasOriginProof(headers) || !["public", "www", "admin", "api"].includes(surfaceOf(headers))) return "unknown";
  const ip = headers.get(hasProxyProof(headers) ? PROXY_IP_HEADER : "cf-connecting-ip")?.trim();
  if (!ip || !isIP(ip)) return "unknown";
  // IPv6 is normalized to /64 to avoid trivial evasion with temporary addresses.
  if (isIP(ip) === 6) {
    let expanded: string;
    try { expanded = new URL(`http://[${ip}]/`).hostname.slice(1, -1); } catch { return "unknown"; }
    const [left, right] = expanded.split("::");
    const a = left ? left.split(":") : [], b = right ? right.split(":") : [];
    const missing = 8 - a.length - b.length;
    if (missing < 0) return "unknown";
    const groups = right === undefined ? a : [...a, ...Array(missing).fill("0"), ...b];
    return groups.slice(0, 4).map((part) => part.padStart(4, "0")).join(":") + "::/64";
  }
  return ip;
}
export function isAdminPath(path: string) { return path.toLowerCase() === "/admin" || path.toLowerCase().startsWith("/admin/"); }
export function isAsset(path: string) {
  return path.startsWith("/_next/static/") || path.startsWith("/_next/image") ||
    /^\/(?:brand|images|illustrations|icons|uploads)\//.test(path) ||
    ["/icon.svg", "/favicon.ico", "/apple-touch-icon.png"].includes(path);
}
const apiReads = new Set(["/api/recherche", "/api/health", "/api/readiness"]);
const isRead = (method: string) => method === "GET" || method === "HEAD";
export type Boundary = { kind: "allow"; surface: Surface; path: string } |
  { kind: "deny"; status: 404 | 403 | 405 } | { kind: "redirect"; target: string };

export function hostBoundary(headers: HeaderReader, pathname: string, method: string, search = ""): Boundary {
  const surface = surfaceOf(headers);
  if (!hasOriginProof(headers) || surface === "unknown") return { kind: "deny", status: 404 };
  // Reject ambiguous encodings before any role/host routing, including double decoding.
  if (/%(?:00|25|2f|5c)/i.test(pathname) || pathname.includes("\\")) return { kind: "deny", status: 404 };
  let path: string;
  try { path = decodeURIComponent(pathname); } catch { return { kind: "deny", status: 404 }; }
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || /[\0-\x1f\x7f]/.test(path) || path.split("/").some(p => p === "." || p === "..")) return { kind: "deny", status: 404 };
  // The SEO Worker is the sole intentional direct-origin exception, signed and read-only.
  if (surface === "seo") return path === "/sitemap.xml" && isRead(method) ? { kind: "allow", surface, path } : { kind: "deny", status: 404 };
  if (surface === "www") {
    if (isAdminPath(path) || !isRead(method)) return { kind: "deny", status: 404 };
    return { kind: "redirect", target: PUBLIC_ORIGIN + pathname + search };
  }
  if (path.startsWith("/_next/data/") || path.startsWith("/api/admin")) return { kind: "deny", status: 404 };
  if (surface === "api") {
    if (path === "/robots.txt" && isRead(method)) return { kind: "allow", surface, path };
    if (!apiReads.has(path)) return { kind: "deny", status: 404 };
    if (!isRead(method) && method !== "OPTIONS") return { kind: "deny", status: 405 };
    return { kind: "allow", surface, path };
  }
  if (surface === "admin") {
    if (path === "/robots.txt" && isRead(method)) return { kind: "allow", surface, path };
    if (path === "/" && isRead(method)) return { kind: "redirect", target: ADMIN_ORIGIN + "/admin" };
    if (isAdminPath(path)) {
      if (!isRead(method) && headers.get("origin") !== ADMIN_ORIGIN) return { kind: "deny", status: 403 };
      return { kind: "allow", surface, path };
    }
    if (isAsset(path) && isRead(method)) return { kind: "allow", surface, path };
    // Existing public links in administrative screens return to the canonical site,
    // never a user-supplied host; no cross-host POST or session forwarding.
    if (isRead(method) && !path.startsWith("/api/") && path !== "/sw.js" && !path.startsWith("/push/")) return { kind: "redirect", target: PUBLIC_ORIGIN + pathname + search };
    return { kind: "deny", status: 404 };
  }
  if (isAdminPath(path)) return { kind: "deny", status: 404 };
  if (path.startsWith("/api/") && !apiReads.has(path) && path !== "/api/campaigns/event") return { kind: "deny", status: 404 };
  if (apiReads.has(path) && !isRead(method)) return { kind: "deny", status: 405 };
  if (path === "/api/campaigns/event" && method !== "POST") return { kind: "deny", status: 405 };
  if (!isRead(method) && headers.get("origin") !== PUBLIC_ORIGIN) return { kind: "deny", status: 403 };
  return { kind: "allow", surface: "public", path };
}

export function requestBudgets(surface: Surface, path: string, method: string): { key: string; limit: number; seconds: number }[] {
  // Static build files/fonts are best served by the CDN. Uploaded files and image transformations
  // can consume backend work, so they retain a shared budget.
  if (surface === "seo" || path === "/robots.txt" || (isAsset(path) && !path.startsWith("/uploads/") && !path.startsWith("/_next/image"))) return [];
  if (path === "/api/health" || path === "/api/readiness") return [{key:"health",limit:20,seconds:60}];
  if (path === "/api/recherche") return [{key:"search",limit:50,seconds:60},{key:"search-burst",limit:15,seconds:10}];
  if (path === "/api/campaigns/event") return [{key:"campaign",limit:120,seconds:60}];
  if (surface === "admin") return [{key:"admin",limit:120,seconds:60}, ...(!isRead(method) ? [{key:"admin-write",limit:20,seconds:10}] : [])];
  if (isAsset(path)) return [{key:"media",limit:180,seconds:60}];
  return [{key:"public",limit:180,seconds:60}, ...(!isRead(method) ? [{key:"public-write",limit:20,seconds:10}] : [])];
}

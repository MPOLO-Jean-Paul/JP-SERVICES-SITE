import "server-only";
import { contentTypeFor, readCampaignImage } from "@/server/storage";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Cloudflare-CDN-Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-site",
  "Content-Security-Policy": "default-src 'none'; sandbox",
};

export async function campaignImageResponse(key?: string | null) {
  const type = key ? contentTypeFor(key) : "";
  const file = key && /^image\/(?:jpeg|png|webp|gif|avif)$/.test(type)
    ? await Promise.resolve().then(() => readCampaignImage(key)).catch(() => null)
    : null;
  if (!file) return new Response("Introuvable", { status: 404, headers });
  return new Response(file.body, {
    headers: { ...headers, "Content-Type": type, ...(file.size ? { "Content-Length": String(file.size) } : {}) },
  });
}

// Edge SEO endpoints for the production domain only. No credentials or DB access.
// The origin may sleep; robots.txt and the fallback sitemap never depend on it.
const HOST = "jp-services.org";
const BASE = "https://" + HOST;
const ORIGIN = "https://jp-services-official-free.onrender.com";
const PUBLIC = ["/","/services","/formations","/formations-en-ligne","/logiciels","/scolia","/projets","/forum","/actualites","/partenariat","/a-propos","/contact","/aide","/solution-digitale","/produits","/conditions","/confidentialite","/cookies"];
const PRIVATE = ["/admin","/api/","/activation","/inscription","/connexion","/mot-de-passe-oublie","/mot-de-passe/","/profil","/abonnements","/notifications","/mes-projets","/recherche","/newsletter/preferences","/visio/","/forum/nouveau","/forum/*/modifier"];
const VERIFY = "/google61d3cd9a5a09193f.html";
const robots = (isolated) => ["User-agent: *", "Allow: /", ...PRIVATE.filter(p => !isolated || p !== "/admin").map(p => "Disallow: " + p), "Sitemap: " + BASE + "/sitemap.xml", ""].join("\n");
const FALLBACK = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + PUBLIC.map(p => "<url><loc>" + BASE + p + "</loc></url>").join("\n") + "\n</urlset>\n";
function isCanonicalLocation(location) {
  if (!location.startsWith(BASE + "/")) return false;
  const path = location.slice(BASE.length);
  return PUBLIC.includes(path) || /^\/(?:formations|actualites|forum|projets)\/[1-9]\d*$/.test(path);
}
function reply(body, type, ttl, method, source) {
  return new Response(method === "HEAD" ? null : body, { headers: {
    "content-type": type + "; charset=utf-8",
    "cache-control": "public, max-age=" + ttl,
    "x-content-type-options": "nosniff",
    "x-jp-seo-source": source,
  } });
}
const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname !== HOST && url.hostname !== "www." + HOST) return new Response("Not found", {status:404});
    if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", {status:405,headers:{allow:"GET, HEAD"}});
    if (url.hostname !== HOST || url.protocol !== "https:") return Response.redirect(BASE + url.pathname + url.search, 308);
    if (url.pathname === "/robots.txt") return reply(robots(env?.JP_HOST_ISOLATION === "1"), "text/plain", 300, request.method, "edge");
    if (url.pathname === VERIFY) return reply("google-site-verification: google61d3cd9a5a09193f.html", "text/html", 300, request.method, "edge");
    if (url.pathname === "/sitemap.xml") {
      const key = new Request(BASE + "/sitemap.xml");
      const cache = globalThis.caches?.default;
      try {
        const cached = await cache?.match(key);
        if (cached) return request.method === "HEAD" ? new Response(null, {headers:cached.headers}) : cached;
      } catch { /* cache is optional */ }
      let timer;
      try {
        const controller = new AbortController();
        timer = setTimeout(() => controller.abort(), 2000);
        const origin = await fetch(ORIGIN + "/sitemap.xml", { signal: controller.signal, redirect:"manual", headers: env?.JP_EDGE_ORIGIN_SECRET ? { "x-jp-origin-proof": env.JP_EDGE_ORIGIN_SECRET } : {} });
        if (origin.ok && /(?:application|text)\/xml/i.test(origin.headers.get("content-type") || "")) {
          const xml = await origin.text();
          const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
          if (xml.length < 1_000_000 && xml.includes("<urlset") && xml.includes("</urlset>") &&
              PUBLIC.every(p => locations.includes(BASE + p)) &&
              new Set(locations).size === locations.length && locations.every(isCanonicalLocation)) {
            const response = reply(xml, "application/xml", 300, "GET", "origin");
            if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
            return request.method === "HEAD" ? new Response(null, {headers:response.headers}) : response;
          }
        }
      } catch { /* sleeping origin, timeout, or bad XML: serve known public URLs */ }
      finally { clearTimeout(timer); }
      return reply(FALLBACK, "application/xml", 60, request.method, "edge-fallback");
    }
    return new Response("Not found", {status:404});
  }
};
export default worker;

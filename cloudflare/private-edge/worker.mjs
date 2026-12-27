// Two fixed custom domains, one fixed HTTPS origin. No open proxy, no public apex interception.
const upstream = "https://jp-services-official-free.onrender.com";
const allowed = new Set(["admin.jp-services.org", "api-web.jp-services.org"]);
const secretValid = s => typeof s === "string" && /^[A-Za-z0-9_-]{43,128}$/.test(s);
const denied = () => new Response("Introuvable", {status:404, headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
export default { async fetch(request, env) {
  const url = new URL(request.url);
  if (url.protocol !== "https:" || !allowed.has(url.hostname) || url.port || env.JP_HOST_ISOLATION !== "1" || !secretValid(env.JP_PROXY_ORIGIN_SECRET)) return denied();
  const admin = url.hostname === "admin.jp-services.org";
  // Require the Access assertion on the privileged surface; backend verifies cryptographically.
  const accessJWT = request.headers.get("cf-access-jwt-assertion");
  if (admin && !accessJWT) return denied();
  const headers = new Headers(request.headers);
  for (const key of [...headers.keys()]) {
    if (/^(?:x-jp-|x-forwarded-|cf-access-|cf-connecting-|cf-worker|true-client-ip$|forwarded$|host$)/i.test(key)) headers.delete(key);
  }
  headers.set("x-jp-proxy-proof", env.JP_PROXY_ORIGIN_SECRET);
  headers.set("x-jp-proxy-host", url.hostname);
  headers.set("x-jp-proxy-ip", request.headers.get("CF-Connecting-IP") ?? "");
  headers.set("x-forwarded-host", url.hostname);
  headers.set("x-forwarded-proto", "https");
  // Never forward public or Access cookies to the API/Render. Admin only uses host-only app session.
  const session = admin ? (request.headers.get("cookie") ?? "").split(";").map(part=>part.trim()).find(part=>part.startsWith("__Host-jp_admin_session=")) : null;
  headers.delete("cookie");
  if (session) headers.set("cookie",session);
  if (admin) headers.set("cf-access-jwt-assertion",accessJWT);
  const target = new URL(upstream);
  target.pathname = url.pathname;
  target.search=url.search;
  try {
    const response = await fetch(target, {method:request.method, headers, body:["GET","HEAD"].includes(request.method) ? undefined : request.body, redirect:"manual", cf:{cacheTtl:0,cacheEverything:false}});
    const out = new Headers(response.headers);
    out.delete("x-jp-proxy-proof"); out.delete("x-jp-origin-proof"); out.delete("x-jp-proxy-host"); out.delete("x-jp-proxy-ip");
    const location = out.get("location");
    if (location) {
      const redirected = new URL(location,url.origin);
      if (redirected.origin === upstream) out.set("location",url.origin+redirected.pathname+redirected.search+redirected.hash);
      else if (![url.origin,"https://jp-services.org"].includes(redirected.origin)) return denied();
    }
    if (!admin) out.delete("set-cookie");
    out.set("Cache-Control","private, no-store"); out.set("X-Robots-Tag","noindex, nofollow"); out.set("Referrer-Policy","no-referrer");
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers:out});
  } catch { return new Response("Service temporairement indisponible",{status:503,headers:{"Cache-Control":"no-store","Retry-After":"15"}}); }
}};

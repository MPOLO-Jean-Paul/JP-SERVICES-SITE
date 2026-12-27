import { afterEach, describe, expect, it, vi } from "vitest";
import { ADMIN_ORIGIN, API_ORIGIN, PUBLIC_ORIGIN, adminUrl, publicHref, hostBoundary, requestBudgets, surfaceOf, trustedVisitorIp } from "@/server/security/host-policy";
const proof = "synthetic_" + "a".repeat(43);
const request = (host: string, extra: Record<string,string> = {}) => new Headers({host,"x-jp-origin-proof":proof,"cf-connecting-ip":"192.0.2.1",...extra});
const setup = () => vi.stubEnv("JP_EDGE_ORIGIN_SECRET", proof);
afterEach(() => vi.unstubAllEnvs());

describe("isolation par origine", () => {
  it("refuse le domaine Render, un Host inconnu et toute preuve absente ou fausse", () => {
    setup();
    expect(hostBoundary(request("jp-services-official-free.onrender.com"), "/admin", "GET")).toEqual({kind:"deny",status:404});
    expect(hostBoundary(request("admin.jp-services.org.evil.test"), "/admin", "GET")).toEqual({kind:"deny",status:404});
    for (const bad of ["", "b".repeat(proof.length), proof+","+proof]) expect(hostBoundary(request("jp-services.org",{"x-jp-origin-proof":bad}),"/", "GET")).toEqual({kind:"deny",status:404});
    expect(surfaceOf(request("jp-services.org",{"x-forwarded-host":"admin.jp-services.org"}))).toBe("public");
  });
  it("authentifie le proxy gratuit sans faire confiance aux en-têtes clients ou au domaine SCOLIA", () => {
    setup();
    const proxyProof = "synthetic_proxy_" + "b".repeat(43);
    vi.stubEnv("JP_PROXY_ORIGIN_SECRET", proxyProof);
    const proxy = request("jp-services-official-free.onrender.com", {"x-jp-origin-proof":"","x-jp-proxy-proof":proxyProof,"x-jp-proxy-host":"admin.jp-services.org","x-jp-proxy-ip":"192.0.2.19",origin:ADMIN_ORIGIN});
    expect(surfaceOf(proxy)).toBe("admin");
    expect(trustedVisitorIp(proxy)).toBe("192.0.2.19");
    expect(hostBoundary(proxy, "/admin/connexion", "POST")).toMatchObject({kind:"allow",surface:"admin"});
    expect(hostBoundary(request("jp-services-official-free.onrender.com",{"x-jp-proxy-host":"admin.jp-services.org"}),"/admin","GET")).toEqual({kind:"deny",status:404});
    expect(surfaceOf(request("jp-services.org", {"x-jp-proxy-host":"admin.jp-services.org","x-jp-proxy-proof":proxyProof}))).toBe("public");
    expect(hostBoundary(request("api.jp-services.org"),"/api/recherche","GET")).toEqual({kind:"deny",status:404});
  });
  it("ne publie aucun chemin admin sur le site/alias, encodé ou non", () => {
    setup();
    for (const path of ["/admin","/admin/connexion","/admin/initialisation","/admin/newsletter/export","/Admin","/%61dmin","/admin%2Fconnexion","/%2561dmin","/api/admin/x","/_next/data/build/admin.json"]) {
      expect(hostBoundary(request("jp-services.org"),path,"GET")).toEqual({kind:"deny",status:404});
    }
    expect(hostBoundary(request("www.jp-services.org"),"/admin","GET")).toEqual({kind:"deny",status:404});
  });
  it("réserve les routes console aux hôtes autorisés et refuse les écritures provenant d'une autre origine", () => {
    setup();
    const admin = request("admin.jp-services.org");
    expect(hostBoundary(admin,"/","GET")).toEqual({kind:"redirect",target:ADMIN_ORIGIN+"/admin"});
    expect(hostBoundary(admin,"/admin/connexion","GET")).toMatchObject({kind:"allow",surface:"admin"});
    expect(hostBoundary(admin,"/admin/connexion","POST")).toEqual({kind:"deny",status:403});
    expect(hostBoundary(request("admin.jp-services.org",{origin:PUBLIC_ORIGIN}),"/admin/connexion","POST")).toEqual({kind:"deny",status:403});
    expect(hostBoundary(request("admin.jp-services.org",{origin:ADMIN_ORIGIN}),"/admin/connexion","POST")).toMatchObject({kind:"allow",surface:"admin"});
    expect(hostBoundary(admin,"/formations","GET","?q=x")).toEqual({kind:"redirect",target:PUBLIC_ORIGIN+"/formations?q=x"});
    expect(hostBoundary(admin,"/connexion","POST")).toEqual({kind:"deny",status:404});
    expect(hostBoundary(admin,"/sw.js","GET")).toEqual({kind:"deny",status:404});
  });
  it("conserve les routes publiques, Google par action de connexion, recherche et métriques consenties", () => {
    setup();
    const publicSite = request("jp-services.org", {origin:PUBLIC_ORIGIN});
    for (const path of ["/", "/connexion", "/inscription", "/api/recherche", "/api/health", "/_next/static/a.js"]) expect(hostBoundary(publicSite,path,"GET")).toMatchObject({kind:"allow",surface:"public"});
    for (const path of ["/connexion","/contact","/api/campaigns/event"]) expect(hostBoundary(publicSite,path,"POST")).toMatchObject({kind:"allow",surface:"public"});
    expect(hostBoundary(request("jp-services.org",{origin:ADMIN_ORIGIN}),"/connexion","POST")).toEqual({kind:"deny",status:403});
  });
  it("restreint l'hôte API à des lectures exactes, sans session, et le Worker SEO au sitemap signé", () => {
    setup();
    const api = request(new URL(API_ORIGIN).host);
    for (const path of ["/api/recherche","/api/health","/api/readiness"]) expect(hostBoundary(api,path,"GET")).toMatchObject({kind:"allow",surface:"api"});
    expect(hostBoundary(api,"/api/recherche","POST")).toEqual({kind:"deny",status:405});
    for (const path of ["/","/admin","/connexion","/api/campaigns/event","/api/admin","/_next/static/app.js"]) expect(hostBoundary(api,path,"GET")).toEqual({kind:"deny",status:404});
    const seo = request("jp-services-official-free.onrender.com");
    expect(hostBoundary(seo,"/sitemap.xml","GET")).toMatchObject({kind:"allow",surface:"seo"});
    expect(hostBoundary(seo,"/sitemap.xml","POST")).toEqual({kind:"deny",status:404});
  });
  it("ne prend l'IP que du proxy authentifié, limite les IPv6 à leur /64 et ignore les faux x-forwarded-for", () => {
    setup();
    expect(trustedVisitorIp(request("jp-services.org",{"x-forwarded-for":"198.51.100.5"}))).toBe("192.0.2.1");
    expect(trustedVisitorIp(request("jp-services.org",{"cf-connecting-ip":"bad"}))).toBe("unknown");
    expect(trustedVisitorIp(request("jp-services.org",{"cf-connecting-ip":"2001:db8:abcd:1234::1"}))).toBe(trustedVisitorIp(request("jp-services.org",{"cf-connecting-ip":"2001:db8:abcd:1234::2"})));
    expect(trustedVisitorIp(request("jp-services.org",{"x-jp-origin-proof":"spoofed"}))).toBe("unknown");
    expect(trustedVisitorIp(request("example.test"))).toBe("unknown");
  });
  it("applique un quota par minute et par tranche de dix secondes aux services coûteux sans limiter les fichiers de build", () => {
    expect(requestBudgets("public","/connexion","POST")).toEqual([{key:"public",limit:180,seconds:60},{key:"public-write",limit:20,seconds:10}]);
    expect(requestBudgets("api","/api/recherche","GET")).toEqual(requestBudgets("public","/api/recherche","GET"));
    expect(requestBudgets("admin","/admin/messages","GET")[0]?.seconds).toBe(60);
    expect(requestBudgets("public","/_next/static/app.js","GET")).toEqual([]);
    expect(requestBudgets("public","/_next/image","GET")).toHaveLength(1);
    vi.stubEnv("JP_HOST_ISOLATION","1");
    expect(adminUrl("/admin/messages?id=9")).toBe(ADMIN_ORIGIN+"/admin/messages?id=9");
    expect(publicHref("/")).toBe(PUBLIC_ORIGIN+"/");
    expect(publicHref("/formations/1")).toBe(PUBLIC_ORIGIN+"/formations/1");
    expect(()=>publicHref("//other.example.test")).toThrow();
    vi.stubEnv("JP_HOST_ISOLATION","0");
    expect(publicHref("/formations/1")).toBe("/formations/1");
  });
});

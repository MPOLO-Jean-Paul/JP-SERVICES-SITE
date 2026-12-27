import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

const request = path => new Request("https://jp-services.org" + path);
test("robots available without contacting origin", async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async () => { throw Error("origin asleep"); };
  try {
    const res = await worker.fetch(request("/robots.txt"), {}, {});
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-jp-seo-source"), "edge");
    const body = await res.text();
    assert.match(body,/^User-agent: \*/);
    assert.match(body,/Allow: \//);
    assert.doesNotMatch(body,/Disallow: \/admin/);
    assert.doesNotMatch(body,/^Disallow: \/$/m);
    assert.doesNotMatch(body,/^Host:/m);
  } finally { globalThis.fetch=old; }
});
test("sitemap stays available on 503 and excludes private pages", async () => {
  const old=globalThis.fetch;
  globalThis.fetch=async()=>new Response("Unavailable",{status:503});
  try {
    const res=await worker.fetch(request("/sitemap.xml"),{},{});
    assert.equal(res.status,200);
    assert.equal(res.headers.get("x-jp-seo-source"),"edge-fallback");
    const body=await res.text();
    assert.equal([...body.matchAll(/<loc>/g)].length,18);
    assert.doesNotMatch(body,/<loc>[^<]*\/admin/);
    assert.match(body,/<loc>https:\/\/jp-services.org\/<\/loc>/);
  } finally { globalThis.fetch=old; }
});
test("www redirects and verification remains accessible", async () => {
  const res=await worker.fetch(new Request("https://www.jp-services.org/robots.txt"),{},{});
  assert.equal(res.status,308);
  assert.equal(res.headers.get("location"),"https://jp-services.org/robots.txt");
  const verification=await worker.fetch(request("/google61d3cd9a5a09193f.html"),{},{});
  assert.equal(await verification.text(),"google-site-verification: google61d3cd9a5a09193f.html");
});
test("private paths are never served by this worker",async()=>{
  assert.equal((await worker.fetch(request("/admin"),{},{})).status,404);
});

test("a canonical sitemap is forwarded and filtered or duplicate URLs use the fallback", async () => {
  const old = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("Sleeping", { status: 503 });
    const fallback = await (await worker.fetch(request("/sitemap.xml"), {}, {})).text();
    for (const [suffix, source] of [
      ["<url><loc>https://jp-services.org/formations/9</loc></url>", "origin"],
      ["<url><loc>https://jp-services.org/formations?tarif=free</loc></url>", "edge-fallback"],
      ["<url><loc>https://jp-services.org/services</loc></url>", "edge-fallback"],
      ["<url><loc>https://jp-services.org/forum/9/modifier</loc></url>", "edge-fallback"],
    ]) {
      const body = fallback.replace("</urlset>", suffix + "</urlset>");
      globalThis.fetch = async () => new Response(body, { headers: { "content-type": "application/xml" } });
      const response = await worker.fetch(request("/sitemap.xml"), {}, {});
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("x-jp-seo-source"), source);
    }
  } finally {
    globalThis.fetch = old;
  }
});

test("an origin which never answers is aborted and served from the fallback", async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async (_url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
  try {
    const response = await worker.fetch(request("/sitemap.xml"), {}, {});
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-jp-seo-source"), "edge-fallback");
  } finally {
    globalThis.fetch = old;
  }
});


test("isolated robots do not advertise admin; sitemap origin proof is not returned", async () => {
  const old = globalThis.fetch;
  const dummy = "synthetic-only";
  try {
    globalThis.fetch = async (_url, options) => {
      assert.equal(options.headers["x-jp-origin-proof"], dummy);
      return new Response("offline", {status:503});
    };
    const env = { JP_EDGE_ORIGIN_SECRET: dummy, JP_HOST_ISOLATION:"1" };
    const robots = await worker.fetch(request("/robots.txt"),env,{});
    assert.doesNotMatch(await robots.text(), /Disallow: \/admin/);
    const res=await worker.fetch(request("/sitemap.xml"),env,{});
    assert.equal(res.headers.get("x-jp-origin-proof"),null);
    assert.doesNotMatch(await res.text(),/synthetic-only/);
  } finally { globalThis.fetch = old; }
});

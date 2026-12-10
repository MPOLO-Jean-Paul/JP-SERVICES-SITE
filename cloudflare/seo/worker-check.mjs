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
    const body = await res.text();
    assert.match(body,/^User-agent: \*/);
    assert.match(body,/Allow: \//);
    assert.match(body,/Disallow: \/admin/);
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

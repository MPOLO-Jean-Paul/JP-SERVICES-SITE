/** Isolated integration test against the actual built Next server; no external traffic. */
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';

const port = 3108;
const proof = process.env.JP_EDGE_ORIGIN_SECRET;
const proxyProof = process.env.JP_PROXY_ORIGIN_SECRET;
assert(proxyProof?.startsWith("synthetic_"), "Test-only proxy proof required");
assert(proof?.startsWith('synthetic_'), 'Test-only origin proof required');
const request = (host, path, {method='GET', extra={}, authenticated=true}={}) => new Promise((resolve,reject) => {
  const req = http.request({host:'127.0.0.1',port,path,method,timeout:15000,headers:{Host:host,...(authenticated?{'x-jp-origin-proof':proof}:{}),'cf-connecting-ip':'192.0.2.11',...extra}},response=>{
    let body=''; response.setEncoding('utf8'); response.on('data',data=>{body+=data}); response.on('end',()=>resolve({status:response.statusCode,headers:response.headers,body}));
  }); req.on('timeout',()=>req.destroy(new Error('Timeout'))); req.on('error',reject); req.end();
});
for(let i=0;i<90;i++) {
  try { const res=await request('jp-services.org','/'); if(res.status===200) break; } catch { /* start */ }
  if(i===89) throw new Error('Local isolated server failed to start');
  await new Promise(r=>setTimeout(r,1000));
}
assert.equal((await request('jp-services.org','/',{authenticated:false})).status,404);
assert.equal((await request('jp-services-official-free.onrender.com','/',{authenticated:false})).status,404);
assert.equal((await request('jp-services.org','/admin/connexion')).status,404);
assert.equal((await request('jp-services.org','/admin/newsletter/export')).status,404);
assert.equal((await request('jp-services.org','/%61dmin/connexion')).status,404);
assert.equal((await request('jp-services.org','/admin/connexion',{extra:{'x-forwarded-host':'admin.jp-services.org'}})).status,404);
assert.equal((await request('api-web.jp-services.org','/admin/connexion')).status,404);
assert.equal((await request('api.jp-services.org','/api/recherche?q=formation')).status,404); // Reserved SCOLIA host: never claim it.
assert.equal((await request('admin.jp-services.org','/admin/connexion')).status,404);
assert.equal((await request('admin.jp-services.org','/admin/connexion',{extra:{'cf-access-jwt-assertion':'forged.jwt.token'}})).status,404);
const login=await request('jp-services.org','/connexion');
assert.equal(login.status,200); assert.doesNotMatch(login.body,/href="\/admin\/connexion"/);
const graph=JSON.parse(fs.readFileSync(".next/jp-public-asset-policy.json","utf8"));
assert(graph.privateOnly.length>0);
for(const f of graph.privateOnly) assert.equal((await request("jp-services.org","/_next/"+f)).status,404);
for(const f of graph.publicWeb) assert.equal((await request("jp-services.org","/_next/"+f)).status,200);
const robots=await request("jp-services.org","/robots.txt"); assert.doesNotMatch(robots.body,/Disallow: \/admin/);
assert.equal((await request("jp-services.org","/_next/static/chunks/hidden.js.map")).status,404);
assert.equal((await request('jp-services.org','/connexion',{method:'POST',extra:{Origin:'https://admin.jp-services.org'}})).status,403);
const search=await request('api-web.jp-services.org','/api/recherche?q=formation',{extra:{Origin:'https://jp-services.org'}});
assert.equal(search.status,200); assert.equal(search.headers['access-control-allow-origin'],'https://jp-services.org'); assert.equal(search.headers['access-control-allow-credentials'],undefined); assert.equal(search.headers['set-cookie'],undefined); assert(Array.isArray(JSON.parse(search.body).results));
assert.equal((await request('api-web.jp-services.org','/api/recherche?q=formation',{extra:{Origin:'https://untrusted.example.test'}})).status,403);
assert.equal((await request('api-web.jp-services.org','/api/campaigns/event',{method:'POST',extra:{Origin:'https://jp-services.org'}})).status,404);
assert.match((await request('api-web.jp-services.org','/robots.txt')).body,/Disallow: \/\s*$/);
// Request quota on isolated PostgreSQL only; same validated edge IP despite forged forwarded headers.
for(let i=0;i<20;i++) {
  const status=(await request('api-web.jp-services.org','/api/health',{extra:{'cf-connecting-ip':'192.0.2.29','x-forwarded-for':`198.51.100.${i+1}`}})).status;
  assert.equal(status, 200);
}
const blocked=await request('api-web.jp-services.org','/api/health',{extra:{'cf-connecting-ip':'192.0.2.29','x-forwarded-for':'203.0.113.1'}});
assert.equal(blocked.status,429); assert.equal(blocked.headers['retry-after'],'60');
assert.equal((await request('api-web.jp-services.org','/api/health',{extra:{'cf-connecting-ip':'192.0.2.30'}})).status,200);
assert.equal((await request('jp-services-official-free.onrender.com','/sitemap.xml')).status,200);
const tunneled=await request('jp-services-official-free.onrender.com','/api/recherche?q=formation',{authenticated:false,extra:{"x-jp-proxy-proof":proxyProof,"x-jp-proxy-host":"api-web.jp-services.org","x-jp-proxy-ip":"192.0.2.31",Origin:"https://jp-services.org"}});
assert.equal(tunneled.status,200); assert.equal(tunneled.headers['access-control-allow-origin'],'https://jp-services.org');
assert.equal((await request('jp-services-official-free.onrender.com','/api/recherche',{extra:{"x-jp-proxy-host":"api-web.jp-services.org"}})).status,404);
console.log('Isolation HTTP : hôtes, origines, accès admin refusés, CORS, quota 429 partagé et sitemap vérifiés sur le build réel.');

// Derive the public asset graph from the actual Next App Router production build.
// No manually guessed chunk names; include transitive lazy-load dependencies.
import fs from "node:fs";
import path from "node:path";
const root=path.resolve(".next");
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const scan=s=>[...s.matchAll(/(?:\/_next\/)?(static\/[a-zA-Z0-9_./-]+\.(?:js|css|woff2|woff|ttf))/g)].map(x=>x[1]);
const publicFiles=new Set(), adminFiles=new Set();
const references=walk(path.join(root,"server/app")).filter(f=>/(?:client-reference-manifest\.js|build-manifest\.json|react-loadable-manifest\.json)$/.test(f));
if (!references.length) throw new Error("Missing Next route asset manifests");
for(const f of references){
 const destination=f.split(path.sep).includes("admin")?adminFiles:publicFiles;
 for(const ref of scan(fs.readFileSync(f,"utf8")))destination.add(ref);
}
for(const f of ["build-manifest.json","fallback-build-manifest.json"]){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,f),"utf8"));
 for(const ref of [...(manifest.polyfillFiles??[]),...(manifest.lowPriorityFiles??[]),...(manifest.rootMainFiles??[])])publicFiles.add(ref);
}
const closeGraph=set=>{
 const queue=[...set];
 for(const f of queue){
  if(!/\.(?:js|css)$/.test(f))continue;
  const filename=path.join(root,f);if(!fs.existsSync(filename))continue;
  for(const dep of scan(fs.readFileSync(filename,"utf8")))if(!set.has(dep)){set.add(dep);queue.push(dep);}
 }
};
closeGraph(publicFiles);closeGraph(adminFiles);
const privateOnly=[...adminFiles].filter(f=>!publicFiles.has(f)&&/\.(?:js|css)$/.test(f)).sort();
if(!privateOnly.length)throw new Error("No exclusive admin chunks found; verify route classification");
const publicWeb=[...publicFiles].filter(f=>/\.(?:js|css)$/.test(f)&&fs.existsSync(path.join(root,f))).sort();
const adminLink=/(?:["']\s*\/admin(?:\/|["'])|https?:\/\/admin\.jp-services\.org|admin\.jp-services\.org)/i;
for(const f of publicWeb){
 const content=fs.readFileSync(path.join(root,f),"utf8");
 if(adminLink.test(content)) throw new Error("Admin destination in public asset: "+f);
}
fs.writeFileSync(path.join(root,"jp-public-asset-policy.json"),JSON.stringify({version:1,publicWeb,privateOnly}));
console.log("Actual asset graph:",publicWeb.length,"public JS/CSS,",privateOnly.length,"admin-only JS/CSS; no admin destination literal in public graph.");

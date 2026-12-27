import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";

let publicAssets: Set<string> | null | undefined;
function assets(): Set<string> | null {
 if (publicAssets !== undefined) return publicAssets;
 try {
   const manifest = JSON.parse(readFileSync(join(process.cwd(), ".next", "jp-public-asset-policy.json"),"utf8"));
   publicAssets = manifest.version === 1 && Array.isArray(manifest.publicWeb) && manifest.publicWeb.length > 0
     ? new Set<string>(manifest.publicWeb) : null;
 } catch { publicAssets = null; }
 return publicAssets;
}
export function publicAssetAllowed(path: string) {
 if (path.endsWith(".map")) return false;
 if (!/^\/_next\/static\/.*\.(?:js|css)$/.test(path)) return true;
 // Unknown assets and private-only bundles never leave the public host after cutover.
 return assets()?.has(path.slice("/_next/".length)) ?? false;
}

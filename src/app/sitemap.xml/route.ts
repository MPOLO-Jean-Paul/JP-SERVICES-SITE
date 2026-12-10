import { db, schema } from "@/server/db";
import { SITE_URL } from "@/lib/seo";
import { inArray } from "drizzle-orm";

export const dynamic = "force-dynamic";
const PUBLIC_PATHS = ["/","/services","/formations","/formations-en-ligne","/logiciels","/scolia","/projets","/forum","/actualites","/partenariat","/a-propos","/contact","/aide","/solution-digitale","/produits","/conditions","/confidentialite","/cookies"];
type Entry = { url: string; lastModified?: Date };
const escapeXml = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]!);

async function bounded<T>(load: () => Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([Promise.resolve().then(load), new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 2500); })]);
  } catch { return null; }
  finally { if (timer) clearTimeout(timer); }
}

export async function GET() {
  const preview = process.env.JP_PREVIEW_MODE === "1";
  const entries: Entry[] = preview ? [] : PUBLIC_PATHS.map(path => ({ url: SITE_URL + path }));
  let complete = !preview;
  if (!preview) {
    const [formations, actualites, posts, projets] = await Promise.all([
      bounded(async () => await db.select({ id: schema.formations.id, d: schema.formations.dateCreation }).from(schema.formations)),
      bounded(async () => await db.select({ id: schema.actualites.id, d: schema.actualites.datePublication }).from(schema.actualites)),
      bounded(async () => await db.select({ id: schema.posts.id, d: schema.posts.datePublication }).from(schema.posts)),
      bounded(async () => await db.select({ id: schema.projets.id }).from(schema.projets).where(inArray(schema.projets.statut, ["valide", "approuve"]))),
    ]);
    complete = [formations, actualites, posts, projets].every(rows => rows !== null);
    // Creation/publication timestamps are not guaranteed to reflect subsequent edits.
    for (const [prefix, rows] of [["formations", formations], ["actualites", actualites], ["forum", posts], ["projets", projets]] as const) {
      for (const row of rows ?? []) entries.push({ url: SITE_URL + "/" + prefix + "/" + row.id });
    }
  }
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries.map(e => "<url><loc>" + escapeXml(e.url) + "</loc></url>").join("\n") + "\n</urlset>\n";
  return new Response(xml, { headers: {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": preview ? "no-store" : complete ? "public, max-age=300, s-maxage=900, stale-while-revalidate=300" : "public, max-age=60, s-maxage=60",
    ...(preview ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
  } });
}

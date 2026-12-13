import { getLogiciel } from "@/server/services/content";
import { canonicalUploadKey, contentTypeFor, readUpload } from "@/server/storage";

export const dynamic = "force-dynamic";

const notFound = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const softwareId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(softwareId) || softwareId < 1) return notFound();

  const logiciel = await getLogiciel(softwareId);
  if (logiciel?.statut !== "publie") return notFound();

  const key = canonicalUploadKey(logiciel.image.trim());
  if (!key?.startsWith("uploads/logiciels/")) return notFound();
  const contentType = contentTypeFor(key);
  if (!contentType.startsWith("image/") || contentType === "image/svg+xml") return notFound();

  const image = await readUpload(key, "uploads/logiciels/");
  if (!image) return notFound();

  return new Response(image.body, {
    headers: {
      "Content-Type": contentType,
      ...(image.size ? { "Content-Length": String(image.size) } : {}),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

"use server";
import { randomBytes } from "node:crypto";
import { rateLimit } from "@/server/security/rate-limit";
import { storeUpload, readUpload, deleteUpload } from "@/server/storage";
import { teamErrorCode } from "@/lib/team-save-error";
import type { FormState } from "@/server/actions/contact";
import { requireAdminAction, fail, ok } from "./_helpers";

export async function testTeamStorageAction(_previous: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdminAction();
  if (process.env.JP_PREVIEW_MODE === "1") return fail("Test indisponible en mode démonstration.");
  if (fd.get("confirm_storage") !== "1") return fail("Confirmez le test du stockage.");
  if (!(await rateLimit("team-storage-probe:" + admin.id, 3, 300))) return fail("Test temporairement indisponible. Réessayez plus tard.");
  const reference = randomBytes(4).toString("hex").toUpperCase();
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgyNvyHwADtgIivj2ESQAAAABJRU5ErkJggg==", "base64");
  let key: string | undefined;
  let phase = "write";
  try {
    key = await storeUpload(new File([new Uint8Array(bytes)], "probe.png", { type: "image/png" }), "image", "equipe");
    phase = "read";
    const saved = await readUpload(key, "uploads/equipe/");
    if (!saved) throw new Error("ReadUnavailable");
    const actual = Buffer.from(await new Response(saved.body).arrayBuffer());
    if (!bytes.equals(actual)) throw new Error("ReadMismatch");
    phase = "cleanup";
    await deleteUpload(key);
    return ok("Écriture et lecture de la photo de test réussies. Nettoyage demandé. Réf. " + reference);
  } catch (error) {
    console.error("[team-storage-probe]", { reference, phase, code: teamErrorCode(error) });
    return fail((phase === "write" ? "Le stockage n’a pas confirmé l’écriture de l’image de test." : "La lecture de l’image de test n’a pas été confirmée.") + " Réf. " + reference);
  } finally {
    if (key && phase !== "cleanup") await deleteUpload(key);
  }
}

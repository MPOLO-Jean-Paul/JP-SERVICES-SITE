import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/env";

// Opaque presentation identifier, NOT an authentication or authorization token.
// Bound to the current user and resource, domain-separated from session hashes.
// Existing numeric links remain a fallback after APP_SECRET rotation.
export const PROGRAMME_REF_PATTERN = /^prg_[A-Za-z0-9_-]{43}$/;

export function programmeReference(userId: number, formationId: number) {
  return "prg_" + createHmac("sha256", env.APP_SECRET)
    .update(`jp-private-programme-v1:${userId}:${formationId}`)
    .digest("base64url");
}
export function programmePath(userId: number, formationId: number) {
  return "/abonnements/programme/" + programmeReference(userId, formationId);
}
export function resolveProgrammeReference(reference: string, userId: number, ownedFormationIds: readonly number[]): number | undefined {
  if (!PROGRAMME_REF_PATTERN.test(reference)) return undefined;
  const input = Buffer.from(reference);
  return ownedFormationIds.find(id => timingSafeEqual(input, Buffer.from(programmeReference(userId,id))));
}

export type TeamSaveStage = "read" | "photo" | "database";
export function teamErrorCode(error: unknown): string {
  let current: unknown = error;
  for (let i = 0; i < 4 && current && typeof current === "object"; i++) {
    const value = current as { code?: unknown; name?: unknown; cause?: unknown };
    if (typeof value.code === "string" && /^[A-Za-z0-9_]{1,50}$/.test(value.code)) return value.code;
    if (value.cause && value.cause !== current) { current = value.cause; continue; }
    if (typeof value.name === "string" && /^[A-Za-z0-9_]{1,50}$/.test(value.name)) return value.name;
    break;
  }
  return "unknown";
}
export function teamErrorMessage(stage: TeamSaveStage, code: string): string {
  if (stage === "photo") {
    if (["AccessDenied","InvalidAccessKeyId","SignatureDoesNotMatch","NoSuchBucket","Forbidden"].includes(code)) return "Le stockage refuse le téléversement de la photo. Vérifiez les droits et la configuration S3/R2 dans Santé du système. Vous pouvez enregistrer le membre sans photo.";
    if (["NotImplemented","InvalidRequest","InvalidDigest","BadDigest","MissingContentLength"].includes(code)) return "Le stockage a refusé le format de la requête d’envoi. Lancez le test du stockage dans Santé du système ou enregistrez sans photo.";
    return "Le stockage de la photo est indisponible. Réessayez ou enregistrez le membre sans photo pour l’ajouter plus tard.";
  }
  if (code === "23505") return "Un conflit d’enregistrement a été détecté. Rechargez la liste avant de réessayer.";
  if (code === "42501") return "La base de données refuse cette opération. Vérifiez les droits de la connexion PostgreSQL.";
  if (["42P01","42703","23502"].includes(code)) return "La structure de la base de données nécessite une vérification. Contactez l’administration technique.";
  return stage === "read" ? "Impossible de charger le membre à modifier. Réessayez." : "La base de données n’a pas confirmé l’enregistrement. Vérifiez la liste avant de réessayer.";
}

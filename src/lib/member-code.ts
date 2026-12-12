import { createHmac } from "node:crypto";

export function memberCodeFingerprint(
  key: string,
  purpose: "activation" | "reset",
  account: string | number,
  code: string,
) {
  return createHmac("sha256", key).update(JSON.stringify(["jp-member-code-v1", purpose, account, code])).digest("hex");
}

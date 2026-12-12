import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { memberCodeFingerprint } from "../../src/lib/member-code";

test("les empreintes sont propres à la clé, au compte et à l’usage", () => {
  const key = "a1".repeat(32);
  const code = "123456";
  const email = "membre@jp-services.test";
  const activation = memberCodeFingerprint(key, "activation", email, code);
  expect(activation).toMatch(/^[a-f0-9]{64}$/);
  expect(activation).toBe(memberCodeFingerprint(key, "activation", email, code));
  expect(activation).not.toBe(createHash("sha256").update(code).digest("hex"));
  expect(activation).not.toBe(memberCodeFingerprint("b2".repeat(32), "activation", email, code));
  expect(activation).not.toBe(memberCodeFingerprint(key, "activation", "autre@jp-services.test", code));
  expect(activation).not.toBe(memberCodeFingerprint(key, "reset", email, code));
  expect(memberCodeFingerprint(key, "reset", 1, code)).not.toBe(memberCodeFingerprint(key, "reset", 2, code));
});

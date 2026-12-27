import { describe, expect, it } from "vitest";

/** Test d’intégration : nécessite une base PostgreSQL (DATABASE_URL). Ignoré sinon. */
const url = process.env.DATABASE_URL ?? "";
describe.skipIf(!url.startsWith("postgres"))("limitation de débit (PostgreSQL)", () => {
  it("compte les tentatives et bloque au-delà de la limite", async () => {
    process.env.APP_SECRET ??= "test-secret-0123456789abcdefghijklmnopqrstuvwxyz";
    process.env.SKIP_ENV_VALIDATION = "1";
    const { rateLimit } = await import("@/server/security/rate-limit");
    const key = `test:${Date.now()}`;
    expect(await rateLimit(key, 2, 60)).toBe(true);
    expect(await rateLimit(key, 2, 60)).toBe(true);
    expect(await rateLimit(key, 2, 60)).toBe(false);
  });
  it("partage la limite atomique entre requêtes simultanées", async () => {
    process.env.APP_SECRET ??= "test-secret-0123456789abcdefghijklmnopqrstuvwxyz";
    process.env.SKIP_ENV_VALIDATION = "1";
    const { rateLimitResult } = await import("@/server/security/rate-limit");
    const key = `synthetic-concurrent:${Date.now()}`;
    const replies = await Promise.all(Array.from({length:12}, () => rateLimitResult(key, 3, 60)));
    expect(replies.filter(x => x === "allowed")).toHaveLength(3);
    expect(replies.filter(x => x === "blocked")).toHaveLength(9);
  });
});

import { describe, expect, it } from "vitest";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { verifyAccessToken } from "@/server/security/access-token";

describe("signature et audience Cloudflare Access (clés synthétiques locales)", () => {
  it("vérifie JWT signé, émetteur, audience, expiration, type et identité, jamais un simple en-tête", async () => {
    const pair = await generateKeyPair("RS256", {extractable:true});
    const imposter = await generateKeyPair("RS256", {extractable:true});
    const publicKey = await exportJWK(pair.publicKey);
    const keys = createLocalJWKSet({ keys: [{ ...publicKey, kid: "test", alg: "RS256" }] });
    const config = {issuer:"https://example-team.cloudflareaccess.com",audience:"a".repeat(64)};
    const mint = (overrides: {issuer?:string;audience?:string;expiry?:string;type?:string;email?:string;sub?:string;wrongKey?:boolean} = {}) => new SignJWT({type:overrides.type ?? "app",email:overrides.email ?? "admin@example.test"})
      .setProtectedHeader({alg:"RS256",kid:"test"})
      .setIssuer(overrides.issuer ?? config.issuer).setAudience(overrides.audience ?? config.audience)
      .setIssuedAt().setExpirationTime(overrides.expiry ?? "5m").setSubject(overrides.sub ?? "account-example")
      .sign(overrides.wrongKey ? imposter.privateKey : pair.privateKey);
    expect(await verifyAccessToken(await mint(),config,keys)).toBe("account-example");
    for(const overrides of [{issuer:"https://wrong.cloudflareaccess.com"},{audience:"b".repeat(64)},{expiry:"1h ago"},{type:"service"},{email:"unknown"},{sub:""},{wrongKey:true}]) {
      expect(await verifyAccessToken(await mint(overrides),config,keys)).toBeNull();
    }
    expect(await verifyAccessToken("forged.jwt",config,keys)).toBeNull();
  });
});

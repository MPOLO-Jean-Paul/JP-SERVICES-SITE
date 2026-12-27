import "server-only";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { type HeaderReader, hasOriginProof, isolationEnabled, surfaceOf } from "./host-policy";

type AccessConfig = { issuer: string; audience: string };
export function accessConfig(): AccessConfig | null {
  const issuer = process.env.JP_ACCESS_TEAM_ORIGIN;
  const audience = process.env.JP_ACCESS_ADMIN_AUD;
  if (!issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !audience || !/^[a-f0-9]{64}$/.test(audience)) return null;
  return { issuer, audience };
}
const jwks = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
function remoteKeys(issuer: string) {
  let keys = jwks.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer), { timeoutDuration: 3000 });
    jwks.set(issuer, keys);
  }
  return keys;
}
export async function verifyAccessToken(token: string, config: AccessConfig, keys: JWTVerifyGetKey): Promise<string | null> {
  if (token.length > 8192) return null;
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: config.issuer, audience: config.audience, algorithms: ["RS256"], requiredClaims: ["exp", "iat", "sub", "email"], clockTolerance: 5 });
    if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 255 || typeof payload.email !== "string" || !payload.email.includes("@")) return null;
    if (payload.type !== "app") return null;
    return payload.sub;
  } catch { return null; }
}
export async function adminAccessSubject(headers: HeaderReader): Promise<string | null> {
  if (!isolationEnabled() || surfaceOf(headers) !== "admin" || !hasOriginProof(headers)) return null;
  const config = accessConfig(), token = headers.get("cf-access-jwt-assertion");
  if (!config || !token) return null;
  return verifyAccessToken(token, config, remoteKeys(config.issuer));
}

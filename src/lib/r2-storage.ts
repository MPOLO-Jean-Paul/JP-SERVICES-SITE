/** Apply compatibility settings only to actual Cloudflare R2 S3 endpoints. */
export function isR2Endpoint(endpoint: string | undefined): boolean {
  if (!endpoint) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.r2\.cloudflarestorage\.com$/i.test(url.hostname);
  } catch { return false; }
}

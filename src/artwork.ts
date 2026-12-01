const allowedHosts = new Set([
  "coverartarchive.org",
  "ia800000.us.archive.org"
]);

function isAllowedHost(hostname: string): boolean {
  return allowedHosts.has(hostname) || hostname === "archive.org" || hostname.endsWith(".archive.org");
}

async function fetchArtwork(url: string, fetcher: typeof fetch): Promise<Response | undefined> {
  const current = new URL(url);
  if (current.protocol !== "https:" || !isAllowedHost(current.hostname)) return undefined;
  const response = await fetcher(current, { redirect: "follow", signal: AbortSignal.timeout(2200) });
  const finalUrl = response.url ? new URL(response.url) : current;
  if (finalUrl.protocol !== "https:" || !isAllowedHost(finalUrl.hostname)) return undefined;
  return response;
}

export async function inlineArtwork(url: string | undefined, fetcher: typeof fetch): Promise<string | undefined> {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !isAllowedHost(parsed.hostname)) return undefined;
    const response = await fetchArtwork(parsed.toString(), fetcher);
    if (!response) return undefined;
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.startsWith("image/")) return undefined;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > 1_500_000) return undefined;
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return `data:${type};base64,${btoa(binary)}`;
  } catch {
    return undefined;
  }
}

export async function artworkAvailable(url: string | undefined, fetcher: typeof fetch): Promise<boolean> {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname)) return false;
    const response = await fetchArtwork(parsed.toString(), fetcher);
    if (!response) return false;
    const available = response.ok && (response.headers.get("content-type") ?? "").startsWith("image/");
    await response.body?.cancel();
    return available;
  } catch {
    return false;
  }
}

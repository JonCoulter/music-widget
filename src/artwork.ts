const allowedHosts = new Set([
  "coverartarchive.org",
  "ia800000.us.archive.org",
  "lastfm.freetls.fastly.net",
  "lastfm-img2.akamaized.net"
]);

export async function inlineArtwork(url: string | undefined, fetcher: typeof fetch): Promise<string | undefined> {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname)) return undefined;
    const response = await fetcher(parsed, { signal: AbortSignal.timeout(2200) });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.startsWith("image/")) return undefined;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > 350_000) return undefined;
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return `data:${type};base64,${btoa(binary)}`;
  } catch {
    return undefined;
  }
}

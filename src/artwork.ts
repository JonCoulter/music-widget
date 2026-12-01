const allowedHosts = new Set([
  "coverartarchive.org",
  "ia800000.us.archive.org"
]);

export async function inlineArtwork(url: string | undefined, fetcher: typeof fetch): Promise<string | undefined> {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname)) return undefined;
    const response = await fetcher(parsed, { redirect: "manual", signal: AbortSignal.timeout(2200) });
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

export async function artworkAvailable(url: string | undefined, fetcher: typeof fetch): Promise<boolean> {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname)) return false;
    const response = await fetcher(parsed, { redirect: "manual", signal: AbortSignal.timeout(2200) });
    return response.ok && (response.headers.get("content-type") ?? "").startsWith("image/");
  } catch {
    return false;
  }
}

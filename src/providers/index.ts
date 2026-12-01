import { lastFmProvider } from "./lastfm";
import { listenBrainzProvider } from "./listenbrainz";
import type { Provider, ProviderContext, ProviderName, Track } from "../types";

const providers: Record<ProviderName, Provider> = {
  lastfm: lastFmProvider,
  listenbrainz: listenBrainzProvider
};

export async function getRecent(
  user: string,
  source: ProviderName,
  limit: number,
  context: ProviderContext
): Promise<{ tracks: Track[]; provider: ProviderName }> {
  if (!user) throw new Error("A music username is required");
  const order: ProviderName[] = [source, source === "lastfm" ? "listenbrainz" : "lastfm"];
  const errors: string[] = [];
  for (const name of order) {
    const provider = providers[name];
    if (!provider.available(context.env)) continue;
    try {
      const tracks = await provider.recent(user, limit, context);
      if (tracks.length) return { tracks, provider: name };
      errors.push(`${name}: no recent tracks`);
    } catch (error) {
      errors.push(`${name}: ${error instanceof Error ? error.message : "request failed"}`);
    }
  }
  throw new Error(errors.join("; ") || "No music providers are configured");
}

export { providers };

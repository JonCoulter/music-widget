import { listenBrainzProvider } from "./listenbrainz";
import type { ProviderContext, Track } from "../types";

export async function getRecent(
  user: string,
  limit: number,
  context: ProviderContext
): Promise<{ tracks: Track[]; provider: "listenbrainz" }> {
  if (!user) throw new Error("A music username is required");
  const tracks = await listenBrainzProvider.recent(user, limit, context);
  if (!tracks.length) throw new Error("No recent ListenBrainz tracks found");
  return { tracks, provider: "listenbrainz" };
}

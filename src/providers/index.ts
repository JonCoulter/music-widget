import { getContent, getProfileStats } from "./listenbrainz";
import type { ProviderContext, ProfileStats, Track } from "../types";

export async function getRecent(
  user: string,
  limit: number,
  context: ProviderContext
): Promise<{ tracks: Track[]; provider: "listenbrainz" }> {
  if (!user) throw new Error("A music username is required");
  const tracks = await getContent(user, "history", "all", limit, context);
  if (!tracks.length) throw new Error("No recent ListenBrainz tracks found");
  return { tracks, provider: "listenbrainz" };
}

export async function getWidgetContent(
  user: string,
  mode: Parameters<typeof getContent>[1],
  range: string,
  limit: number,
  context: ProviderContext,
  statsMode: "off" | "block" | "block-center" | "compact" = "off"
): Promise<{ tracks: Track[]; provider: "listenbrainz"; stats?: ProfileStats }> {
  if (!user) throw new Error("A music username is required");
  const tracks = await getContent(user, mode, range, limit, context);
  if (!tracks.length) throw new Error(`No ListenBrainz content found for ${mode}`);
  const stats = statsMode === "off" ? undefined : await getProfileStats(user, context);
  return { tracks, provider: "listenbrainz", stats };
}

import type { Provider, Track } from "../types";

const API = "https://ws.audioscrobbler.com/2.0/";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export const lastFmProvider: Provider = {
  name: "lastfm",
  available: (env) => Boolean(env.LASTFM_API_KEY),
  async recent(user, limit, context) {
    if (!context.env.LASTFM_API_KEY) throw new Error("Last.fm is not configured");
    const params = new URLSearchParams({
      method: "user.getrecenttracks",
      user,
      api_key: context.env.LASTFM_API_KEY,
      format: "json",
      limit: String(limit),
      extended: "1"
    });
    const response = await context.fetch(`${API}?${params}`);
    if (!response.ok) throw new Error(`Last.fm returned ${response.status}`);
    const data: any = await response.json();
    if (data.error) throw new Error(text(data.message) || "Last.fm request failed");
    const tracks = Array.isArray(data.recenttracks?.track) ? data.recenttracks.track : [];
    return tracks.map((track: any) => ({
      title: text(track.name) || "Unknown track",
      artist: text(track.artist?.name ?? track.artist) || "Unknown artist",
      album: text(track.album?.["#text"] ?? track.album),
      imageUrl: text(track.image?.find((image: any) => image.size === "large")?.["#text"]) || undefined,
      url: text(track.url) || undefined,
      playedAt: track.date?.uts ? Number(track.date.uts) * 1000 : undefined,
      nowPlaying: track["@attr"]?.nowplaying === "true",
      loved: track.loved === "1"
    }));
  }
};

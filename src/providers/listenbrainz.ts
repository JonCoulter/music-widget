import type { Provider, Track } from "../types";

const API = "https://api.listenbrainz.org/1";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapListen(listen: any): Track {
  const metadata = listen.track_metadata ?? {};
  const additional = metadata.additional_info ?? {};
  const release = text(metadata.release_name);
  const mapping = metadata.mbid_mapping ?? {};
  const mbid = text(additional.recording_mbid || mapping.recording_mbid);
  const releaseMbid = text(additional.release_mbid || mapping.release_mbid || mapping.caa_release_mbid);
  return {
    title: text(metadata.track_name) || "Unknown track",
    artist: text(metadata.artist_name) || "Unknown artist",
    album: release,
    imageUrl: releaseMbid ? `https://coverartarchive.org/release/${releaseMbid}/front-250` : undefined,
    url: mbid ? `https://musicbrainz.org/recording/${mbid}` : undefined,
    playedAt: Number.isFinite(listen.listened_at) ? listen.listened_at * 1000 : undefined,
    nowPlaying: false
  };
}

async function request(path: string, context: Parameters<Provider["recent"]>[2]): Promise<any> {
  const response = await context.fetch(`${API}${path}`, {
    headers: context.env.LISTENBRAINZ_API_KEY ? { Authorization: `Token ${context.env.LISTENBRAINZ_API_KEY}` } : {}
  });
  if (!response.ok) throw new Error(`ListenBrainz returned ${response.status}`);
  return response.json();
}

export const listenBrainzProvider: Provider = {
  name: "listenbrainz",
  available: () => true,
  async recent(user, limit, context) {
    const [playing, history] = await Promise.all([
      request(`/user/${encodeURIComponent(user)}/playing-now`, context),
      request(`/user/${encodeURIComponent(user)}/listens?count=${limit}`, context)
    ]);
    const active = playing?.payload?.playing_now && playing?.payload?.track_metadata
      ? [{ ...mapListen({ track_metadata: playing.payload.track_metadata }), nowPlaying: true }]
      : [];
    return [...active, ...(history?.payload?.listens ?? []).map(mapListen)].slice(0, limit);
  }
};

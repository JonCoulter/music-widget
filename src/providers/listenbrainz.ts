import type { ProfileStats, Provider, Track } from "../types";

const API = "https://api.listenbrainz.org/1";
const OPTIMISTIC_NOW_PLAYING_WINDOW_MS = 5 * 60 * 1000;
const musicBrainzArtworkCache = new Map<string, { expires: number; url?: string }>();

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function coverArtUrls(mapping: any): string[] {
  const caaRelease = text(mapping?.caa_release_mbid);
  const caaId = text(mapping?.caa_id);
  const urls: string[] = [];
  if (caaRelease && caaId) urls.push(`https://coverartarchive.org/release/${caaRelease}/${caaId}-500.jpg`);
  const releaseMbid = text(mapping?.release_mbid || mapping?.releaseMbid);
  if (releaseMbid) urls.push(`https://coverartarchive.org/release/${releaseMbid}/front-250`);
  const releaseGroupMbid = text(mapping?.release_group_mbid || mapping?.releaseGroupMbid);
  if (releaseGroupMbid) urls.push(`https://coverartarchive.org/release-group/${releaseGroupMbid}/front-250`);
  return [...new Set(urls)];
}

function mapListen(listen: any): Track {
  const metadata = listen.track_metadata ?? {};
  const additional = metadata.additional_info ?? {};
  const release = text(metadata.release_name);
  const mapping = metadata.mbid_mapping ?? {};
  const mbid = text(additional.recording_mbid || mapping.recording_mbid);
  return {
    title: text(metadata.track_name) || "Unknown track",
    artist: text(metadata.artist_name) || "Unknown artist",
    album: release,
    imageUrls: [...coverArtUrls(mapping), ...coverArtUrls(additional)],
    imageUrl: [...coverArtUrls(mapping), ...coverArtUrls(additional)][0],
    url: mbid ? `https://musicbrainz.org/recording/${mbid}` : undefined,
    playedAt: Number.isFinite(listen.listened_at) ? listen.listened_at * 1000 : undefined,
    nowPlaying: listen.playing_now === true
  };
}

function mapRecording(recording: any, index: number): Track {
  const recordingMbid = text(recording.recording_mbid);
  return {
    title: text(recording.track_name) || "Unknown track",
    artist: text(recording.artist_name) || "Unknown artist",
    album: text(recording.release_name),
    imageUrls: coverArtUrls(recording),
    imageUrl: coverArtUrls(recording)[0],
    url: recordingMbid ? `https://musicbrainz.org/recording/${recordingMbid}` : undefined,
    nowPlaying: false,
    rank: index + 1,
    playCount: Number.isFinite(recording.listen_count) ? recording.listen_count : undefined
  };
}

async function lookupArtworkByName(track: Track, context: Parameters<Provider["recent"]>[2]): Promise<string | undefined> {
  const key = `${track.artist.toLowerCase()}|${track.title.toLowerCase()}|${track.album.toLowerCase()}`;
  const cached = musicBrainzArtworkCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.url;
  try {
    const query = `artist:"${track.artist}" AND recording:"${track.title}"`;
    const params = new URLSearchParams({
      query,
      fmt: "json",
      limit: "1",
      inc: "releases"
    });
    const response = await context.fetch(`https://musicbrainz.org/ws/2/recording/?${params}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "music-widget/1.0 (https://github.com/JonCoulter/music-widget)"
      },
      signal: AbortSignal.timeout(1800)
    });
    if (!response.ok) return undefined;
    const data: any = await response.json();
    const releaseMbid = text(data.recordings?.[0]?.releases?.[0]?.id);
    const url = releaseMbid ? `https://coverartarchive.org/release/${releaseMbid}/front-250` : undefined;
    musicBrainzArtworkCache.set(key, { expires: Date.now() + 24 * 60 * 60 * 1000, url });
    return url;
  } catch {
    musicBrainzArtworkCache.set(key, { expires: Date.now() + 60 * 1000 });
    return undefined;
  }
}

async function enrichNowPlaying(track: Track, context: Parameters<Provider["recent"]>[2]): Promise<Track> {
  if (track.imageUrl) return track;
  const imageUrl = await lookupArtworkByName(track, context);
  return imageUrl ? { ...track, imageUrl, imageUrls: [imageUrl] } : track;
}

const statsRanges: Record<string, string> = {
  all: "all_time",
  "7day": "week",
  "1month": "month",
  "3month": "quarter",
  "6month": "half_yearly",
  "12month": "year"
};

async function request(path: string, context: Parameters<Provider["recent"]>[2]): Promise<any> {
  const retryable = new Set([429, 500, 502, 503, 504, 525]);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let response: Response;
    try {
      response = await context.fetch(`${API}${path}`, {
        headers: context.env.LISTENBRAINZ_API_KEY ? { Authorization: `Token ${context.env.LISTENBRAINZ_API_KEY}` } : {},
        signal: AbortSignal.timeout(10000)
      });
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
      continue;
    }
    if (response.ok) {
      if (response.status === 204) return {};
      return response.json();
    }
    if (!retryable.has(response.status) || attempt === 2) {
      throw new Error(`ListenBrainz returned ${response.status}`);
    }
    const retryAfter = Number.parseInt(response.headers.get("retry-after") ?? "", 10);
    const delay = Number.isFinite(retryAfter) ? Math.min(2000, retryAfter * 1000) : 150 * (attempt + 1);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  throw new Error("ListenBrainz request failed");
}

export const listenBrainzProvider: Provider = {
  name: "listenbrainz",
  available: () => true,
  async recent(user, limit, context) {
    return getContent(user, "history", "all", limit, context);
  }
};

export async function getProfileStats(user: string, context: Parameters<Provider["recent"]>[2]): Promise<ProfileStats> {
  const encodedUser = encodeURIComponent(user);
  const safeRequest = (path: string) => request(path, context).catch(() => ({}));
  const [listenCount, artists, recordings] = await Promise.all([
    safeRequest(`/user/${encodedUser}/listen-count`),
    safeRequest(`/stats/user/${encodedUser}/artists?range=all_time&count=1`),
    safeRequest(`/stats/user/${encodedUser}/recordings?range=all_time&count=1`)
  ]);
  const listenTotal = listenCount?.payload?.count;
  return {
    loaded: true,
    listens: typeof listenTotal === "number" ? listenTotal : undefined,
    artists: Number.isFinite(artists?.payload?.total_artist_count) ? artists.payload.total_artist_count : undefined,
    tracks: Number.isFinite(recordings?.payload?.total_recording_count) ? recordings.payload.total_recording_count : undefined
  };
}

export async function getContent(
  user: string,
  mode: "smart" | "obsession" | "top" | "recent" | "now" | "list" | "history",
  range: string,
  limit: number,
  context: Parameters<Provider["recent"]>[2]
): Promise<Track[]> {
  const encodedUser = encodeURIComponent(user);
  if (mode === "now") {
    const data = await request(`/user/${encodedUser}/playing-now`, context);
    const listen = data?.payload?.listens?.find((item: any) => item.playing_now);
    return listen ? [await enrichNowPlaying({ ...mapListen(listen), nowPlaying: true }, context)] : [];
  }
  if (mode === "recent" || mode === "history") {
    const count = mode === "recent" ? 1 : Math.min(100, limit);
    const [playing, data] = mode === "history"
      ? await Promise.all([
          request(`/user/${encodedUser}/playing-now`, context),
          request(`/user/${encodedUser}/listens?count=${count}`, context)
        ])
      : [undefined, await request(`/user/${encodedUser}/listens?count=${count}`, context)];
    const playingListen = playing?.payload?.listens?.find((item: any) => item.playing_now);
    const playingTrack = playingListen
      ? await enrichNowPlaying({ ...mapListen(playingListen), nowPlaying: true }, context)
      : undefined;
    const tracks = [
      ...(playingTrack ? [playingTrack] : []),
      ...(data?.payload?.listens ?? []).map(mapListen)
    ];
    const deduplicated = tracks.filter((track: Track, index: number) => index === 0
      || track.title !== tracks[index - 1].title
      || track.artist !== tracks[index - 1].artist).slice(0, limit);
    const first = deduplicated[0];
    if (first?.playedAt && Date.now() - first.playedAt >= 0 && Date.now() - first.playedAt <= OPTIMISTIC_NOW_PLAYING_WINDOW_MS) {
      first.nowPlaying = true;
    }
    return deduplicated;
  }

  const statsRange = mode === "obsession" ? "week" : (statsRanges[range] ?? "all_time");
  const count = mode === "top" || mode === "smart" ? 1 : limit;
  let data = await request(`/stats/user/${encodedUser}/recordings?range=${statsRange}&count=${count}`, context);
  let recordings = data?.payload?.recordings ?? [];
  if (mode === "smart" && recordings.length === 0) {
    data = await request(`/stats/user/${encodedUser}/recordings?range=all_time&count=1`, context);
    recordings = data?.payload?.recordings ?? [];
  }
  if (mode === "smart" && recordings.length === 0) {
    const recent = await request(`/user/${encodedUser}/listens?count=${limit}`, context);
    return (recent?.payload?.listens ?? []).slice(0, limit).map(mapListen);
  }
  if (mode === "list") return recordings.slice(0, limit).map(mapRecording);
  if (mode === "smart" || mode === "obsession" || mode === "top") {
    return recordings.slice(0, 1).map((recording: any, index: number) => mapRecording(recording, index));
  }
  return recordings.slice(0, limit).map(mapRecording);
}

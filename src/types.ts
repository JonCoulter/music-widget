export type ProviderName = "lastfm" | "listenbrainz";

export interface Track {
  title: string;
  artist: string;
  album: string;
  imageUrl?: string;
  url?: string;
  playedAt?: number;
  nowPlaying: boolean;
  loved?: boolean;
}

export interface ProviderContext {
  fetch: typeof fetch;
  env: Env;
}

export interface Provider {
  name: ProviderName;
  available(env: Env): boolean;
  recent(user: string, limit: number, context: ProviderContext): Promise<Track[]>;
}

export interface Env {
  ASSETS?: Fetcher;
  LASTFM_API_KEY?: string;
  LISTENBRAINZ_API_KEY?: string;
  UPSTREAM_CACHE_SECONDS?: string;
  ART_CACHE_SECONDS?: string;
}

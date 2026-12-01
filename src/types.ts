export interface Track {
  title: string;
  artist: string;
  album: string;
  imageUrl?: string;
  imageUrls?: string[];
  url?: string;
  playedAt?: number;
  nowPlaying: boolean;
  loved?: boolean;
  rank?: number;
  playCount?: number;
}

export interface ProfileStats {
  loaded: boolean;
  listens?: number;
  artists?: number;
  tracks?: number;
}

export interface ProviderContext {
  fetch: typeof fetch;
  env: Env;
}

export interface Provider {
  name: "listenbrainz";
  available(env: Env): boolean;
  recent(user: string, limit: number, context: ProviderContext): Promise<Track[]>;
}

export interface Env {
  ASSETS?: Fetcher;
  USAGE_ANALYTICS?: AnalyticsEngineDataset;
  LISTENBRAINZ_API_KEY?: string;
  UPSTREAM_CACHE_SECONDS?: string;
  ART_CACHE_SECONDS?: string;
}

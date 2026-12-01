import { describe, expect, it } from "vitest";
import { getRecent } from "../src/providers";
import type { Env } from "../src/types";

function response(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
}

describe("provider fallback", () => {
  it("falls back from unavailable Last.fm to ListenBrainz", async () => {
    const env: Env = {};
    const fetcher = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("playing-now")) return response({ payload: { playing_now: false } });
      return response({ payload: { listens: [{ listened_at: 1, track_metadata: { track_name: "Song", artist_name: "Artist" } }] } });
    };
    const result = await getRecent("joncoulter", "lastfm", 5, { fetch: fetcher as typeof fetch, env });
    expect(result.provider).toBe("listenbrainz");
    expect(result.tracks[0].title).toBe("Song");
  });
});

import { describe, expect, it } from "vitest";
import { getRecent, getWidgetContent } from "../src/providers";
import type { Env } from "../src/types";

function response(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
}

describe("ListenBrainz provider", () => {
  it("normalizes recent listens", async () => {
    const env: Env = {};
    const fetcher = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("playing-now")) return response({ payload: { playing_now: false } });
      return response({ payload: { listens: [{ listened_at: 1, track_metadata: { track_name: "Song", artist_name: "Artist" } }] } });
    };
    const result = await getRecent("joncoulter", 5, { fetch: fetcher as typeof fetch, env });
    expect(result.provider).toBe("listenbrainz");
    expect(result.tracks[0].title).toBe("Song");
  });

  it("normalizes a now-playing listen", async () => {
    const fetcher = async () => response({
      payload: {
        playing_now: true,
        listens: [{ playing_now: true, track_metadata: { track_name: "Live Song", artist_name: "Artist" } }]
      }
    });
    const result = await getWidgetContent("joncoulter", "now", "all", 5, {
      fetch: fetcher as typeof fetch,
      env: {}
    });
    expect(result.tracks[0].nowPlaying).toBe(true);
    expect(result.tracks[0].title).toBe("Live Song");
  });

  it("falls back to recent history when smart stats are empty", async () => {
    const fetcher = async (input: RequestInfo | URL) => {
      if (String(input).includes("/stats/")) return response({ payload: { recordings: [] } });
      return response({
        payload: {
          listens: [{ listened_at: 1, track_metadata: { track_name: "Recent Song", artist_name: "Artist" } }]
        }
      });
    };
    const result = await getWidgetContent("joncoulter", "smart", "all", 5, {
      fetch: fetcher as typeof fetch,
      env: {}
    });
    expect(result.tracks[0].title).toBe("Recent Song");
  });

  it("removes adjacent duplicate history listens", async () => {
    const fetcher = async () => response({
      payload: {
        listens: [
          { track_metadata: { track_name: "Repeat", artist_name: "Artist" } },
          { track_metadata: { track_name: "Repeat", artist_name: "Artist" } },
          { track_metadata: { track_name: "Next", artist_name: "Artist" } }
        ]
      }
    });
    const result = await getWidgetContent("joncoulter", "history", "all", 5, {
      fetch: fetcher as typeof fetch,
      env: {}
    });
    expect(result.tracks.map((track) => track.title)).toEqual(["Repeat", "Next"]);
  });

  it("optimistically marks a very recent history listen as now playing", async () => {
    const fetcher = async () => response({
      payload: {
        listens: [{
          listened_at: Math.floor(Date.now() / 1000) - 120,
          track_metadata: { track_name: "Current", artist_name: "Artist" }
        }]
      }
    });
    const result = await getWidgetContent("joncoulter", "history", "all", 5, {
      fetch: fetcher as typeof fetch,
      env: {}
    });
    expect(result.tracks[0].nowPlaying).toBe(true);
  });

  it("includes an explicit playing-now track in history", async () => {
    const fetcher = async (input: RequestInfo | URL) => {
      if (String(input).includes("playing-now")) {
        return response({
          payload: {
            listens: [{ playing_now: true, track_metadata: { track_name: "Live", artist_name: "Artist" } }]
          }
        });
      }
      return response({ payload: { listens: [] } });
    };
    const result = await getWidgetContent("joncoulter", "history", "all", 5, {
      fetch: fetcher as typeof fetch,
      env: {}
    });
    expect(result.tracks[0].title).toBe("Live");
    expect(result.tracks[0].nowPlaying).toBe(true);
  });
});

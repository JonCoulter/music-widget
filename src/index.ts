import { Hono } from "hono";
import { artworkAvailable, inlineArtwork } from "./artwork";
import { parseOptions } from "./options";
import { getWidgetContent } from "./providers";
import { getProfileStats } from "./providers/listenbrainz";
import { renderCard, renderError } from "./render";
import type { Env } from "./types";
import { recordUsage } from "./usage";

const app = new Hono<{ Bindings: Env }>();
const cache = new Map<string, { expires: number; value: string; trackCount: number; statsReady: boolean }>();
const artworkCache = new Map<string, { expires: number; value?: string }>();
const contentCache = new Map<string, {
  expires: number;
  result: Awaited<ReturnType<typeof getWidgetContent>>;
}>();
const statsCache = new Map<string, { expires: number; stats: Awaited<ReturnType<typeof getProfileStats>> }>();
const PROFILE_STATS_CACHE_SECONDS = 7 * 24 * 60 * 60;
type WidgetContent = Awaited<ReturnType<typeof getWidgetContent>>;

function boundedSet<T>(map: Map<string, T>, key: string, value: T, maxEntries = 500): void {
  if (!map.has(key) && map.size >= maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest) map.delete(oldest);
  }
  map.set(key, value);
}

async function resolveArtwork(url: string, requestUrl: string, fetcher: typeof fetch, preferProxy = false): Promise<string | undefined> {
  const cached = artworkCache.get(url);
  if (cached && cached.expires > Date.now()) return cached.value;
  let value = preferProxy ? undefined : await inlineArtwork(url, fetcher);
  if (!value && await artworkAvailable(url, fetcher)) {
    const proxy = new URL("/art", requestUrl);
    proxy.searchParams.set("v", "2");
    proxy.searchParams.set("url", url);
    value = proxy.toString();
  }
  boundedSet(artworkCache, url, { value, expires: Date.now() + (value ? 86400 : 60) * 1000 });
  return value;
}

function cacheSeconds(env: Env): number {
  const parsed = Number.parseInt(env.UPSTREAM_CACHE_SECONDS ?? "60", 10);
  return Number.isFinite(parsed) ? Math.min(600, Math.max(10, parsed)) : 60;
}

function contentCacheSeconds(env: Env, mode: string): number {
  return mode === "now" ? Math.min(30, cacheSeconds(env)) : cacheSeconds(env);
}

async function svgResponse(context: any, svg: string, cacheControl = "public, max-age=60, stale-while-revalidate=300", requestId?: string): Promise<Response> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(svg));
  const etag = `"${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}"`;
  const headers = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": cacheControl,
    "ETag": etag,
    "X-Content-Type-Options": "nosniff",
    ...(requestId ? { "X-Widget-Request-Id": requestId } : {})
  };
  return context.body(svg, 200, headers);
}

app.get("/api/health", (context) => context.json({
  ok: true,
  providers: {
    listenbrainz: true
  }
}));

app.get("/art", async (context) => {
  const source = context.req.query("url");
  if (!source) return context.text("Missing artwork URL", 400);
  try {
    const parsed = new URL(source);
    const allowedHost = parsed.hostname === "coverartarchive.org"
      || parsed.hostname === "archive.org"
      || parsed.hostname.endsWith(".archive.org")
      || parsed.hostname === "ia800000.us.archive.org";
    if (parsed.protocol !== "https:" || !allowedHost) {
      return context.text("Artwork host is not allowed", 403);
    }
    const response = await fetch(parsed, {
      redirect: "follow",
      signal: AbortSignal.timeout(5000)
    });
    const finalUrl = response.url ? new URL(response.url) : parsed;
    const allowedFinalHost = finalUrl.hostname === "coverartarchive.org"
      || finalUrl.hostname === "archive.org"
      || finalUrl.hostname.endsWith(".archive.org")
      || finalUrl.hostname === "ia800000.us.archive.org";
    if (finalUrl.protocol !== "https:" || !allowedFinalHost) {
      return context.text("Artwork redirect is not allowed", 403);
    }
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.startsWith("image/")) return context.text("Artwork unavailable", 404);
    return new Response(response.body, {
      status: 200,
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return context.text("Artwork unavailable", 502);
  }
});

app.get("/svg", async (context) => {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();
  let phase = "options";
  const options = parseOptions(new URL(context.req.url));
  if (!options.user) return svgResponse(context, renderError("Add ?user=your-username", options.width, options), "no-store", requestId);

  const key = new URL(context.req.url).pathname + new URL(context.req.url).search;
  const renderTtl = contentCacheSeconds(context.env, options.mode);
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now() && (options.stats === "off" || cached.statsReady)) {
    recordUsage(context.env, {
      user: options.user,
      mode: options.mode,
      range: options.range,
      requestId,
      phase: "cache",
      outcome: "success",
      cache: "hit",
      latencyMs: Date.now() - startedAt,
      trackCount: cached.trackCount
    });
    return svgResponse(context, cached.value, `public, max-age=${renderTtl}, stale-while-revalidate=300`, requestId);
  }

  try {
    phase = "content";
    const contentLimit = options.requireArtwork ? Math.min(20, options.limit * 2) : options.limit;
    const contentTtl = contentCacheSeconds(context.env, options.mode);
    const contentKey = `v3|${options.user.toLowerCase()}|${options.mode}|${options.range}|${contentLimit}`;
    const contentCached = contentCache.get(contentKey);
    let result = contentCached && contentCached.expires > Date.now() ? contentCached.result : undefined;
    const edgeContentKey = new Request(`${new URL(context.req.url).origin}/__music-content/${encodeURIComponent(contentKey)}`);
    let edgeCache: Cache | undefined;
    try {
      edgeCache = await caches.open("music-widget-content");
    } catch {
      // The isolate cache remains available in local development.
    }
    if (!result) {
      try {
        const edgeContent = await edgeCache?.match(edgeContentKey);
        if (edgeContent) {
          result = await edgeContent.json<WidgetContent>();
          boundedSet(contentCache, contentKey, {
            result,
            expires: Date.now() + contentTtl * 1000
          });
        }
      } catch {
        // Continue to the upstream request if the edge cache is unavailable.
      }
    }
    if (!result) {
      result = await getWidgetContent(options.user, options.mode, options.range, contentLimit, {
        fetch: (input, init) => fetch(input, init),
        env: context.env
      }, "off");
      boundedSet(contentCache, contentKey, {
        result,
        expires: Date.now() + contentTtl * 1000
      });
      if (edgeCache) {
        context.executionCtx.waitUntil(edgeCache.put(edgeContentKey, new Response(JSON.stringify(result), {
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": `public, max-age=${contentTtl}`
          }
        })));
      }
    }
    if (!result) throw new Error("Content unavailable");
    phase = "stats";
    let widgetStats = result.stats;
    if (options.stats !== "off") {
      const statsKey = options.user.toLowerCase();
      let cachedStats = statsCache.get(statsKey);
      let edgeStatsCache: Cache | undefined;
      const edgeStatsKey = new Request(`${new URL(context.req.url).origin}/__profile-stats/${encodeURIComponent(statsKey)}`);
      if (!cachedStats) {
        try {
          edgeStatsCache = await caches.open("music-widget-stats");
          const edgeStatsResponse = await edgeStatsCache.match(edgeStatsKey);
          if (edgeStatsResponse) {
            const edgeStats = await edgeStatsResponse.json<Awaited<ReturnType<typeof getProfileStats>>>();
            boundedSet(statsCache, statsKey, {
              stats: edgeStats,
              expires: Date.now() + PROFILE_STATS_CACHE_SECONDS * 1000
            });
            cachedStats = statsCache.get(statsKey);
          }
        } catch {
          // Fall back to background stats refresh.
        }
      }
      if (cachedStats) widgetStats = cachedStats.stats;
      if (!cachedStats || cachedStats.expires <= Date.now()) {
        const previousStats = cachedStats?.stats;
        const refreshStats = getProfileStats(options.user, {
          fetch: (input, init) => fetch(input, init),
          env: context.env
        }).then((stats) => {
          const hasData = stats.listens !== undefined || stats.artists !== undefined || stats.tracks !== undefined;
          const previousHasData = previousStats?.listens !== undefined
            || previousStats?.artists !== undefined
            || previousStats?.tracks !== undefined;
          if (hasData || !previousHasData) {
            boundedSet(statsCache, statsKey, { stats, expires: Date.now() + PROFILE_STATS_CACHE_SECONDS * 1000 });
            if (edgeStatsCache) {
              return edgeStatsCache.put(edgeStatsKey, new Response(JSON.stringify(stats), {
                headers: {
                  "Content-Type": "application/json",
                  "Cache-Control": `public, max-age=${PROFILE_STATS_CACHE_SECONDS}`
                }
              })).then(() => stats);
            }
          }
          return stats;
        });
        if (!cachedStats) {
          const safeRefresh = refreshStats.catch(() => ({ loaded: true }));
          context.executionCtx.waitUntil(safeRefresh);
          widgetStats = await Promise.race([
            safeRefresh,
            new Promise<{ loaded: true }>((resolve) => setTimeout(() => resolve({ loaded: true }), 1500))
          ]);
        } else {
          context.executionCtx.waitUntil(refreshStats.catch(() => undefined));
        }
      }
    }
    const statsReady = options.stats === "off" || widgetStats?.loaded === true;
    phase = "artwork";
    const artwork = new Map<string, string | undefined>();
    const resolveTrackArtwork = async (track: typeof result.tracks[number]) => {
      const candidates = track.imageUrls?.length ? track.imageUrls : track.imageUrl ? [track.imageUrl] : [];
      if (track.imageUrl && candidates.length) {
        let resolved: string | undefined;
        for (const candidate of candidates) {
          resolved = await resolveArtwork(candidate, context.req.url, (input, init) => fetch(input, init), false);
          if (resolved) break;
        }
        artwork.set(track.imageUrl, resolved);
      }
    };
    if (options.requireArtwork) {
      const batchSize = 6;
      for (let index = 0; index < result.tracks.length; index += batchSize) {
        await Promise.all(result.tracks.slice(index, index + batchSize).map(resolveTrackArtwork));
        const available = result.tracks.filter((track) => track.imageUrl && artwork.get(track.imageUrl)).length;
        if (available >= options.limit) break;
      }
    } else {
      await Promise.all(result.tracks.map(resolveTrackArtwork));
    }
    const tracks = options.requireArtwork
      ? result.tracks.filter((track) => track.imageUrl && artwork.get(track.imageUrl)).slice(0, options.limit)
      : result.tracks.slice(0, options.limit);
    if (!tracks.length) throw new Error("No tracks with available album art found");
    phase = "render";
    const svg = renderCard(options, tracks, result.provider, (track) => track.imageUrl ? artwork.get(track.imageUrl) : undefined, widgetStats);
    if (statsReady) {
      boundedSet(cache, key, {
        value: svg,
        expires: Date.now() + renderTtl * 1000,
      trackCount: tracks.length,
      statsReady
      });
    }
    recordUsage(context.env, {
      user: options.user,
      mode: options.mode,
      range: options.range,
      requestId,
      phase,
      outcome: "success",
      cache: "miss",
      latencyMs: Date.now() - startedAt,
      trackCount: tracks.length
    });
    return svgResponse(
      context,
      svg,
      statsReady ? `public, max-age=${renderTtl}, stale-while-revalidate=300` : "no-store",
      requestId
    );
  } catch (error) {
    recordUsage(context.env, {
      user: options.user,
      mode: options.mode,
      range: options.range,
      requestId,
      phase,
      outcome: "error",
      cache: "miss",
      latencyMs: Date.now() - startedAt,
      trackCount: 0,
      errorCode: "content_unavailable"
    });
    const svg = renderError(error instanceof Error ? error.message : "Music service unavailable", options.width, options);
    return svgResponse(context, svg, "no-store", requestId);
  }
});

app.get("/", async (context) => {
  if (!context.env.ASSETS) return context.text("Music widget. Use /svg?user=your-username");
  const assetUrl = new URL("/index.html?build=20261201-builder-fix2", context.req.url);
  const assetResponse = await context.env.ASSETS.fetch(new Request(assetUrl, context.req.raw));
  const headers = new Headers(assetResponse.headers);
  headers.set("Cache-Control", "no-store, max-age=0");
  return new Response(assetResponse.body, {
    status: assetResponse.status,
    headers
  });
});

export default app;

import { Hono } from "hono";
import { inlineArtwork } from "./artwork";
import { parseOptions } from "./options";
import { getWidgetContent } from "./providers";
import { renderCard, renderError } from "./render";
import type { Env } from "./types";
import { recordUsage } from "./usage";

const app = new Hono<{ Bindings: Env }>();
const cache = new Map<string, { expires: number; value: string; trackCount: number }>();
const contentCache = new Map<string, {
  expires: number;
  result: Awaited<ReturnType<typeof getWidgetContent>>;
}>();
const contentInflight = new Map<string, Promise<Awaited<ReturnType<typeof getWidgetContent>>>>();
type WidgetContent = Awaited<ReturnType<typeof getWidgetContent>>;

function cacheSeconds(env: Env): number {
  const parsed = Number.parseInt(env.UPSTREAM_CACHE_SECONDS ?? "60", 10);
  return Number.isFinite(parsed) ? Math.min(600, Math.max(10, parsed)) : 60;
}

app.get("/api/health", (context) => context.json({
  ok: true,
  providers: {
    listenbrainz: true
  }
}));

app.get("/svg", async (context) => {
  const startedAt = Date.now();
  const options = parseOptions(new URL(context.req.url));
  if (!options.user) return context.body(renderError("Add ?user=your-username", options.width), 400, { "Content-Type": "image/svg+xml" });

  const key = new URL(context.req.url).pathname + new URL(context.req.url).search;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) {
    recordUsage(context.env, {
      user: options.user,
      mode: options.mode,
      range: options.range,
      outcome: "success",
      cache: "hit",
      latencyMs: Date.now() - startedAt,
      trackCount: cached.trackCount
    });
    return context.body(cached.value, 200, { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=60, stale-while-revalidate=300" });
  }

  try {
    const contentKey = `${options.user.toLowerCase()}|${options.mode}|${options.range}|${options.limit}`;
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
          contentCache.set(contentKey, {
            result,
            expires: Date.now() + cacheSeconds(context.env) * 1000
          });
        }
      } catch {
        // Continue to the upstream request if the edge cache is unavailable.
      }
    }
    if (!result) {
      let pending = contentInflight.get(contentKey);
      if (!pending) {
        pending = getWidgetContent(options.user, options.mode, options.range, options.limit, {
          fetch: (input, init) => fetch(input, init),
          env: context.env
        }).then(async (freshResult) => {
          contentCache.set(contentKey, {
            result: freshResult,
            expires: Date.now() + cacheSeconds(context.env) * 1000
          });
          try {
            await edgeCache?.put(edgeContentKey, new Response(JSON.stringify(freshResult), {
              headers: {
                "Content-Type": "application/json",
                "Cache-Control": `public, max-age=${cacheSeconds(context.env)}`
              }
            }));
          } catch {
            // The isolate cache still protects subsequent requests locally.
          }
          return freshResult;
        }).finally(() => contentInflight.delete(contentKey));
        contentInflight.set(contentKey, pending);
      }
      result = await pending;
    }
    if (!result) throw new Error("Content unavailable");
    const artwork = new Map<string, string | undefined>();
    await Promise.all(result.tracks.map(async (track) => {
      if (track.imageUrl) artwork.set(track.imageUrl, await inlineArtwork(track.imageUrl, fetch));
    }));
    const svg = renderCard(options, result.tracks, result.provider, (track) => track.imageUrl ? artwork.get(track.imageUrl) : undefined);
    cache.set(key, {
      value: svg,
      expires: Date.now() + cacheSeconds(context.env) * 1000,
      trackCount: result.tracks.length
    });
    recordUsage(context.env, {
      user: options.user,
      mode: options.mode,
      range: options.range,
      outcome: "success",
      cache: "miss",
      latencyMs: Date.now() - startedAt,
      trackCount: result.tracks.length
    });
    return context.body(svg, 200, { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=60, stale-while-revalidate=300" });
  } catch (error) {
    recordUsage(context.env, {
      user: options.user,
      mode: options.mode,
      range: options.range,
      outcome: "error",
      cache: "miss",
      latencyMs: Date.now() - startedAt,
      trackCount: 0,
      errorCode: "content_unavailable"
    });
    const svg = renderError(error instanceof Error ? error.message : "Music service unavailable", options.width);
    return context.body(svg, 200, { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" });
  }
});

app.get("/", async (context) => context.env.ASSETS?.fetch(context.req.raw) ?? context.text("Music widget. Use /svg?user=your-username"));

export default app;

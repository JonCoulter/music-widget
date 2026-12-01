import type { Env } from "./types";

export interface UsageEvent {
  requestId: string;
  user: string;
  mode: string;
  range: string;
  phase: string;
  outcome: "success" | "error";
  cache: "hit" | "miss";
  latencyMs: number;
  trackCount: number;
  errorCode?: string;
}

function safeDimension(value: string): string {
  return value.replace(/[^a-zA-Z0-9_.-]/g, "_").slice(0, 80) || "unknown";
}

/**
 * Analytics Engine writes are deliberately best-effort: metrics must never
 * make an embedded README image fail.
 */
export function recordUsage(env: Env, event: UsageEvent): void {
  try {
    env.USAGE_ANALYTICS?.writeDataPoint({
      blobs: [
        "widget_render",
        safeDimension(event.user.toLowerCase()),
        safeDimension(event.mode),
        safeDimension(event.range),
        event.outcome,
        event.cache,
        event.errorCode ? safeDimension(event.errorCode) : "",
        safeDimension(event.requestId),
        safeDimension(event.phase)
      ],
      doubles: [Math.max(0, Math.round(event.latencyMs)), Math.max(0, event.trackCount)],
      indexes: ["widget_render", event.outcome, event.mode, event.phase]
    });
    if (event.outcome === "error") {
      console.error(JSON.stringify({
        type: "widget_error",
        requestId: event.requestId,
        user: safeDimension(event.user),
        mode: event.mode,
        range: event.range,
        phase: event.phase,
        errorCode: event.errorCode,
        latencyMs: event.latencyMs
      }));
    }
  } catch {
    // Observability must not affect the widget response.
  }
}

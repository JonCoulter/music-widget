import type { Env } from "./types";

export interface UsageEvent {
  user: string;
  mode: string;
  range: string;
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
        event.errorCode ? safeDimension(event.errorCode) : ""
      ],
      doubles: [
        Math.max(0, Math.round(event.latencyMs)),
        Math.max(0, event.trackCount)
      ],
      indexes: ["widget_render", event.outcome, event.mode]
    });
  } catch {
    // Observability must not affect the widget response.
  }
}

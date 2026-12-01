import type { ProviderName } from "./types";

export interface Options {
  user: string;
  source: ProviderName;
  limit: number;
  width: number;
  theme: "dark" | "light" | "midnight";
  background: string;
  accent: string;
  showHeader: boolean;
  showArtwork: boolean;
}

const providerNames: ProviderName[] = ["lastfm", "listenbrainz"];
const themes = ["dark", "light", "midnight"] as const;

function stringParam(value: string | null): string | undefined {
  return value && value.length <= 120 ? value : undefined;
}

function boolParam(value: string | null, fallback: boolean): boolean {
  if (value === null) return fallback;
  return !["0", "false", "no", "off"].includes(value.toLowerCase());
}

function hexParam(value: string | null, fallback: string): string {
  return value && /^#?[0-9a-f]{6}$/i.test(value) ? (value.startsWith("#") ? value : `#${value}`) : fallback;
}

export function parseOptions(url: URL): Options {
  const source = providerNames.includes(url.searchParams.get("source") as ProviderName)
    ? (url.searchParams.get("source") as ProviderName)
    : "listenbrainz";
  const theme = themes.includes(url.searchParams.get("theme") as Options["theme"])
    ? (url.searchParams.get("theme") as Options["theme"])
    : "dark";
  const limit = Math.min(10, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "5", 10) || 5));
  const width = Math.min(900, Math.max(280, Number.parseInt(url.searchParams.get("width") ?? "520", 10) || 520));

  return {
    user: stringParam(url.searchParams.get("user")) ?? "",
    source,
    limit,
    width,
    theme,
    background: theme === "light" ? "#ffffff" : theme === "midnight" ? "#111827" : "#18181b",
    accent: hexParam(url.searchParams.get("accent"), theme === "light" ? "#7c3aed" : "#a78bfa"),
    showHeader: boolParam(url.searchParams.get("header"), true),
    showArtwork: boolParam(url.searchParams.get("art"), true)
  };
}

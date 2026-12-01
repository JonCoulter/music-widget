export interface Options {
  user: string;
  mode: "smart" | "obsession" | "top" | "recent" | "now" | "list" | "history";
  range: "all" | "7day" | "1month" | "3month" | "6month" | "12month";
  limit: number;
  width: number;
  theme: "auto" | "dark" | "legacy" | "light" | "nord" | "catppuccin" | "transparent" | "dracula" | "tokyonight" | "midnight";
  background: string;
  textColor: string;
  artistColor: string;
  metaColor: string;
  accent: string;
  nowColor: string;
  radius: number;
  showHeader: boolean;
  showArtwork: boolean;
  showTime: boolean;
  showUsername: boolean;
  profile: "header" | "footer-left" | "footer-right" | "off";
  footer: "off" | "wave";
}

const themes = ["auto", "dark", "legacy", "light", "nord", "catppuccin", "transparent", "dracula", "tokyonight", "midnight"] as const;
const modes: Options["mode"][] = ["smart", "obsession", "top", "recent", "now", "list", "history"];
const ranges: Options["range"][] = ["all", "7day", "1month", "3month", "6month", "12month"];

function stringParam(value: string | null): string | undefined {
  return value && value.length <= 120 ? value : undefined;
}

function boolParam(value: string | null, fallback: boolean): boolean {
  if (value === null) return fallback;
  return !["0", "false", "no", "off"].includes(value.toLowerCase());
}

function hexParam(value: string | null, fallback: string): string {
  return value && /^(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)
    ? `#${value}`
    : fallback;
}

export function parseOptions(url: URL): Options {
  const mode = modes.includes(url.searchParams.get("mode") as Options["mode"])
    ? (url.searchParams.get("mode") as Options["mode"])
    : "smart";
  const range = ranges.includes(url.searchParams.get("range") as Options["range"])
    ? (url.searchParams.get("range") as Options["range"])
    : "all";
  const theme = themes.includes(url.searchParams.get("theme") as Options["theme"])
    ? (url.searchParams.get("theme") as Options["theme"])
    : "dark";
  const limit = Math.min(10, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "5", 10) || 5));
  const width = Math.min(900, Math.max(280, Number.parseInt(url.searchParams.get("width") ?? "520", 10) || 520));
  const radius = Math.min(40, Math.max(0, Number.parseInt(url.searchParams.get("radius") ?? "14", 10) || 0));
  const palettes: Record<Options["theme"], { background: string; text: string; artist: string; meta: string; accent: string }> = {
    auto: { background: "var(--widget-bg)", text: "var(--widget-text)", artist: "var(--widget-artist)", meta: "var(--widget-meta)", accent: "var(--widget-accent)" },
    dark: { background: "#151b23", text: "#f1f5f9", artist: "#cbd5e1", meta: "#94a3b8", accent: "#60a5fa" },
    legacy: { background: "#212121", text: "#f5f5f5", artist: "#d4d4d4", meta: "#a3a3a3", accent: "#d51007" },
    light: { background: "#ffffff", text: "#18181b", artist: "#52525b", meta: "#71717a", accent: "#7c3aed" },
    nord: { background: "#2e3440", text: "#eceff4", artist: "#88c0d0", meta: "#a3b1c6", accent: "#88c0d0" },
    catppuccin: { background: "#1e1e2e", text: "#cdd6f4", artist: "#b4befe", meta: "#9399b2", accent: "#f5c2e7" },
    transparent: { background: "transparent", text: "#e4e4e7", artist: "#a1a1aa", meta: "#71717a", accent: "#a78bfa" },
    dracula: { background: "#282a36", text: "#f8f8f2", artist: "#bd93f9", meta: "#a7a9b5", accent: "#ff79c6" },
    tokyonight: { background: "#1a1b26", text: "#c0caf5", artist: "#7aa2f7", meta: "#7982a9", accent: "#bb9af7" },
    midnight: { background: "#111827", text: "#f9fafb", artist: "#c4b5fd", meta: "#9ca3af", accent: "#a78bfa" }
  };
  const palette = palettes[theme];
  const profileValues = ["header", "footer-left", "footer-right", "off"] as const;
  const footerValues = ["off", "wave"] as const;
  const profile = profileValues.includes(url.searchParams.get("profile") as Options["profile"])
    ? (url.searchParams.get("profile") as Options["profile"])
    : "header";
  const footer = footerValues.includes(url.searchParams.get("footer") as Options["footer"])
    ? (url.searchParams.get("footer") as Options["footer"])
    : "off";

  return {
    user: stringParam(url.searchParams.get("user")) ?? "",
    mode,
    range,
    limit,
    width,
    theme,
    background: hexParam(url.searchParams.get("bg_color"), palette.background),
    textColor: hexParam(url.searchParams.get("text_color"), palette.text),
    artistColor: hexParam(url.searchParams.get("artist_color"), palette.artist),
    metaColor: hexParam(url.searchParams.get("meta_color"), palette.meta),
    accent: hexParam(url.searchParams.get("accent_color") ?? url.searchParams.get("accent"), palette.accent),
    nowColor: hexParam(url.searchParams.get("now_color"), palette.accent),
    radius,
    showHeader: boolParam(url.searchParams.get("header"), true),
    showArtwork: boolParam(url.searchParams.get("art"), true),
    showTime: boolParam(url.searchParams.get("time"), true),
    showUsername: boolParam(url.searchParams.get("username"), true),
    profile,
    footer
  };
}

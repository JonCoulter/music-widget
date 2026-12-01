export interface Options {
  user: string;
  customTitle?: string;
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
  requireArtwork: boolean;
  showTime: boolean;
  showUsername: boolean;
  showPicture: boolean;
  profile: "header" | "footer-left" | "footer-right" | "off";
  footer: "off" | "wave";
  stats: "off" | "block" | "block-center" | "compact";
}

const themes = ["auto", "dark", "legacy", "light", "nord", "catppuccin", "transparent", "dracula", "tokyonight", "midnight"] as const;
const modes: Options["mode"][] = ["smart", "obsession", "top", "recent", "now", "list", "history"];
const ranges: Options["range"][] = ["all", "7day", "1month", "3month", "6month", "12month"];

function stringParam(value: string | null): string | undefined {
  return value && value.length <= 120 && !/[\u0000-\u001f\u007f]/.test(value) ? value : undefined;
}

function boolParam(value: string | null, fallback: boolean): boolean {
  if (value === null) return fallback;
  const normalized = value.toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function hexParam(value: string | null, fallback: string): string {
  if (!value || !/^(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) return fallback;
  const normalized = value.toLowerCase();
  if (normalized.length === 3 || normalized.length === 4) {
    return `#${Array.from(normalized).map((character) => character + character).join("")}`;
  }
  return `#${normalized}`;
}

function luminance(color: string): number | undefined {
  const hex = color.replace("#", "").slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(hex)) return undefined;
  const channels = [0, 2, 4].map((index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((channel) => channel <= .03928 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
}

function contrastRatio(first: string, second: string): number | undefined {
  const firstLuminance = luminance(first);
  const secondLuminance = luminance(second);
  if (firstLuminance === undefined || secondLuminance === undefined) return undefined;
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + .05) / (darker + .05);
}

export function parseOptions(url: URL): Options {
  const customTitle = stringParam(url.searchParams.get("title"));
  const mode = modes.includes(url.searchParams.get("mode") as Options["mode"])
    ? (url.searchParams.get("mode") as Options["mode"])
    : "history";
  const range = ranges.includes(url.searchParams.get("range") as Options["range"])
    ? (url.searchParams.get("range") as Options["range"])
    : "all";
  const theme = themes.includes(url.searchParams.get("theme") as Options["theme"])
    ? (url.searchParams.get("theme") as Options["theme"])
    : "dark";
  const limit = Math.min(10, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "5", 10) || 5));
  const width = Math.min(1000, Math.max(260, Number.parseInt(url.searchParams.get("width") ?? "400", 10) || 400));
  const parsedRadius = Number.parseInt(url.searchParams.get("radius") ?? "", 10);
  const radius = Number.isFinite(parsedRadius) ? Math.min(40, Math.max(0, parsedRadius)) : 10;
  const palettes: Record<Options["theme"], { background: string; text: string; artist: string; meta: string; accent: string }> = {
    auto: { background: "var(--widget-bg)", text: "var(--widget-text)", artist: "var(--widget-artist)", meta: "var(--widget-meta)", accent: "var(--widget-accent)" },
    dark: { background: "#151b23", text: "#e9eef5", artist: "#9fadbd", meta: "#7d8b9c", accent: "#58a6ff" },
    legacy: { background: "#212121", text: "#f0f0f0", artist: "#b0b0b0", meta: "#8a8a8a", accent: "#d51007" },
    light: { background: "#ffffff", text: "#1f2328", artist: "#59636e", meta: "#818b98", accent: "#d51007" },
    nord: { background: "#2e3440", text: "#eceff4", artist: "#88c0d0", meta: "#7b88a1", accent: "#88c0d0" },
    catppuccin: { background: "#1e1e2e", text: "#cdd6f4", artist: "#cba6f7", meta: "#7f849c", accent: "#f38ba8" },
    transparent: { background: "none", text: "#8b949e", artist: "#8b949e", meta: "#6e7681", accent: "#d51007" },
    dracula: { background: "#282a36", text: "#f8f8f2", artist: "#bd93f9", meta: "#808db4", accent: "#ff79c6" },
    tokyonight: { background: "#1a1b26", text: "#c0caf5", artist: "#7aa2f7", meta: "#767fa9", accent: "#bb9af7" },
    midnight: { background: "#111827", text: "#f9fafb", artist: "#c4b5fd", meta: "#9ca3af", accent: "#a78bfa" }
  };
  const palette = palettes[theme];
  const profileValues = ["header", "footer-left", "footer-right", "off"] as const;
  const footerValues = ["off", "wave"] as const;
  const statsValues = ["off", "block", "block-center", "compact"] as const;
  const profile = profileValues.includes(url.searchParams.get("profile") as Options["profile"])
    ? (url.searchParams.get("profile") as Options["profile"])
    : "header";
  const footer = footerValues.includes(url.searchParams.get("footer") as Options["footer"])
    ? (url.searchParams.get("footer") as Options["footer"])
    : "off";
  const stats = statsValues.includes(url.searchParams.get("stats") as Options["stats"])
    ? (url.searchParams.get("stats") as Options["stats"])
    : "off";
  const background = hexParam(url.searchParams.get("bg_color"), palette.background);
  let textColor = hexParam(url.searchParams.get("text_color"), palette.text);
  let artistColor = hexParam(url.searchParams.get("artist_color"), palette.artist);
  let metaColor = hexParam(url.searchParams.get("meta_color"), palette.meta);
  if (background !== "none" && !background.startsWith("var(") && (contrastRatio(background, textColor) ?? 0) < 4.5) {
    const backgroundLuminance = luminance(background) ?? 0;
    textColor = backgroundLuminance > .5 ? "#1f2328" : "#e9eef5";
    artistColor = backgroundLuminance > .5 ? "#59636e" : "#9fadbd";
    metaColor = backgroundLuminance > .5 ? "#818b98" : "#7d8b9c";
  }

  return {
    user: stringParam(url.searchParams.get("user")) ?? "",
    customTitle,
    mode,
    range,
    limit,
    width,
    theme,
    background,
    textColor,
    artistColor,
    metaColor,
    accent: hexParam(url.searchParams.get("accent_color") ?? url.searchParams.get("accent"), palette.accent),
    nowColor: hexParam(url.searchParams.get("now_color"), palette.accent),
    radius,
    showHeader: boolParam(url.searchParams.get("header"), true),
    showArtwork: boolParam(url.searchParams.get("art"), true),
    requireArtwork: boolParam(url.searchParams.get("art"), true) && boolParam(url.searchParams.get("art_required"), false),
    showTime: boolParam(url.searchParams.get("time"), true),
    showUsername: boolParam(url.searchParams.get("username"), true),
    showPicture: boolParam(url.searchParams.get("picture"), true),
    profile,
    footer,
    stats
  };
}

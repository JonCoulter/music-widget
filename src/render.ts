import type { Options } from "./options";
import type { Track } from "./types";

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
  }[character] ?? character));
}

function relativeTime(timestamp?: number): string {
  if (!timestamp) return "recently";
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export function renderError(message: string, width = 520): string {
  const safe = escapeXml(message);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="96" viewBox="0 0 ${width} 96" role="img" aria-label="${safe}"><rect width="100%" height="100%" rx="14" fill="#18181b"/><text x="24" y="42" fill="#fafafa" font-family="system-ui,sans-serif" font-size="16" font-weight="700">Music widget</text><text x="24" y="68" fill="#a1a1aa" font-family="system-ui,sans-serif" font-size="13">${safe}</text></svg>`;
}

export function renderCard(options: Options, tracks: Track[], provider: string, artwork: (track: Track) => string | undefined): string {
  const titles: Record<Options["mode"], string> = {
    smart: "Your music",
    obsession: "Most played this week",
    top: "Top track",
    recent: "Recently played",
    now: "Now playing",
    list: "Top tracks",
    history: "Listening history"
  };
  const titleText = titles[options.mode];
  const rowHeight = 68;
  const headerHeight = options.showHeader ? 54 : 18;
  const height = headerHeight + tracks.length * rowHeight + 18;
  const rows = tracks.map((track, index) => {
    const y = headerHeight + index * rowHeight;
    const art = options.showArtwork ? artwork(track) : undefined;
    const title = escapeXml(track.title);
    const artist = escapeXml(track.artist);
    const timestamp = track.nowPlaying ? "now playing" : relativeTime(track.playedAt);
    const stat = track.playCount ? ` · ${track.playCount} plays` : "";
    const rank = track.rank ? `${track.rank}. ` : "";
    const artMarkup = art
      ? `<image href="${art}" x="20" y="${y + 8}" width="48" height="48" preserveAspectRatio="xMidYMid slice"/>`
      : `<rect x="20" y="${y + 8}" width="48" height="48" rx="8" fill="${options.accent}"/><text x="44" y="${y + 39}" text-anchor="middle" fill="${options.background}" font-size="22">♫</text>`;
    const indicator = track.nowPlaying ? ` <tspan fill="${options.accent}">●</tspan>` : "";
    return `<g>${artMarkup}<text x="82" y="${y + 28}" fill="${options.theme === "light" ? "#18181b" : "#fafafa"}" font-family="system-ui,sans-serif" font-size="14" font-weight="700">${rank}${title}${indicator}</text><text x="82" y="${y + 47}" fill="${options.theme === "light" ? "#52525b" : "#a1a1aa"}" font-family="system-ui,sans-serif" font-size="12">${artist} · ${escapeXml(timestamp)}${stat}</text></g>`;
  }).join("");
  const foreground = options.theme === "light" ? "#18181b" : "#fafafa";
  const secondary = options.theme === "light" ? "#71717a" : "#a1a1aa";
  const header = options.showHeader
    ? `<text x="20" y="31" fill="${foreground}" font-family="system-ui,sans-serif" font-size="17" font-weight="800">${titleText}</text><text x="${options.width - 20}" y="30" text-anchor="end" fill="${secondary}" font-family="system-ui,sans-serif" font-size="11">${escapeXml(provider)}</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${options.width}" height="${height}" viewBox="0 0 ${options.width} ${height}" role="img" aria-label="${escapeXml(titleText)}"><title>${escapeXml(titleText)}</title><rect width="100%" height="100%" rx="14" fill="${options.background}"/>${header}${rows}</svg>`;
}

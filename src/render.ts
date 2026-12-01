import type { Options } from "./options";
import type { ProfileStats, Track } from "./types";

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
  }[character] ?? character));
}

function truncate(value: string, maxCharacters: number): string {
  const characters = Array.from(value);
  if (characters.length <= maxCharacters) return value;
  return `${characters.slice(0, Math.max(1, maxCharacters - 1)).join("")}…`;
}

function relativeTime(timestamp?: number): string {
  if (!timestamp) return "recently";
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  if (seconds < 2629800) return `${Math.floor(seconds / 604800)}w ago`;
  if (seconds < 31557600) return `${Math.floor(seconds / 2629800)}mo ago`;
  return `${Math.floor(seconds / 31557600)}y ago`;
}

export function renderError(message: string, width = 520, options?: Options): string {
  const safe = escapeXml(message);
  const background = options?.background ?? "#18181b";
  const textColor = options?.textColor ?? "#fafafa";
  const metaColor = options?.metaColor ?? "#a1a1aa";
  const radius = options?.radius ?? 10;
  const title = options?.customTitle || "Music widget";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="96" viewBox="0 0 ${width} 96" role="img" aria-label="${safe}"><title>${escapeXml(title)}</title><rect x=".5" y=".5" width="${width - 1}" height="95" rx="${radius}" fill="${background}" stroke="${metaColor}" stroke-opacity=".28"/><text x="16" y="42" fill="${textColor}" font-family="system-ui,sans-serif" font-size="16" font-weight="600">${escapeXml(title)}</text><text x="16" y="68" fill="${metaColor}" font-family="system-ui,sans-serif" font-size="13">${safe}</text></svg>`;
}

function formatCount(value?: number): string {
  if (value === undefined) return "—";
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function renderAvatar(cx: number, cy: number, color: string): string {
  return `<circle cx="${cx}" cy="${cy}" r="10" fill="${color}" fill-opacity=".16"/><path d="M${cx - 5} ${cy + 1}a5 5 0 0 1 10 0M${cx - 6} ${cy}v4M${cx + 6} ${cy}v4" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`;
}

export function renderCard(options: Options, tracks: Track[], provider: string, artwork: (track: Track) => string | undefined, stats?: ProfileStats): string {
  const titles: Record<Options["mode"], string> = {
    smart: "Recently Played",
    obsession: "Most played this week",
    top: "Top track",
    recent: "Recently played",
    now: "Now playing",
    list: "Top tracks",
    history: "Recently Played"
  };
  const titleText = options.customTitle || titles[options.mode];
  const horizontalPadding = 16;
  const artworkSize = 32;
  const rowHeight = 56;
  const headerHeight = options.showHeader ? 44 : 16;
  const statItems = stats
    ? [
        { label: "Listens", value: stats.listens },
        { label: "Artists", value: stats.artists },
        { label: "Tracks", value: stats.tracks }
      ].filter((item) => item.value !== undefined)
    : [];
  const statsHeight = options.stats === "off" || statItems.length === 0 ? 0 : options.stats === "compact" ? 28 : 48;
  const hasFooterProfile = options.profile === "footer-left" || options.profile === "footer-right";
  const footerExtra = hasFooterProfile || options.footer === "wave"
    ? 32
    : statsHeight > 0
      ? 0
      : options.profile === "off"
        ? 0
        : 18;
  const footerHeight = statsHeight + footerExtra;
  const height = headerHeight + tracks.length * rowHeight + footerHeight;
  const rows = tracks.map((track, index) => {
    const y = headerHeight + index * rowHeight;
    const art = options.showArtwork ? artwork(track) : undefined;
    const textX = options.showArtwork ? 60 : horizontalPadding;
    const availableCharacters = Math.max(14, Math.floor((options.width - textX - (options.showTime ? 82 : 20)) / 7));
    const title = truncate(track.title, availableCharacters);
    const artist = truncate(track.artist, availableCharacters);
    const timestamp = track.nowPlaying ? "now playing" : relativeTime(track.playedAt);
    const stat = track.playCount ? ` · ${track.playCount} plays` : "";
    const rank = track.rank ? `${track.rank}. ` : "";
    const artworkY = y + (rowHeight - artworkSize) / 2;
    const artMarkup = !options.showArtwork
      ? ""
      : art
        ? `<image href="${escapeXml(art)}" x="${horizontalPadding}" y="${artworkY}" width="${artworkSize}" height="${artworkSize}" clip-path="inset(0 round 6px)" preserveAspectRatio="xMidYMid slice"/>`
        : `<g><rect x="${horizontalPadding}" y="${artworkY}" width="${artworkSize}" height="${artworkSize}" rx="6" fill="${options.placeholderColor}"/><circle cx="${horizontalPadding + artworkSize / 2}" cy="${artworkY + artworkSize / 2}" r="9" fill="none" stroke="${options.placeholderInk}" stroke-width="3" stroke-opacity=".8"/><circle cx="${horizontalPadding + artworkSize / 2}" cy="${artworkY + artworkSize / 2}" r="3" fill="${options.placeholderInk}"/></g>`;
    const indicator = track.nowPlaying
      ? `<g transform="translate(${options.width - 100} ${y + rowHeight / 2})" fill="${options.nowColor}"><rect class="music-eq" x="0" y="-4" width="2" height="8"/><rect class="music-eq" x="4" y="-7" width="2" height="14" style="animation-delay:.2s"/><rect class="music-eq" x="8" y="-5" width="2" height="10" style="animation-delay:.1s"/></g>`
      : "";
    const metadata = [artist, stat.replace(/^ · /, "")].filter(Boolean).join(" · ");
    const timeMarkup = options.showTime
      ? `<g transform="translate(${options.width - horizontalPadding} ${y + rowHeight / 2})"><text x="0" y="0" dominant-baseline="middle" text-anchor="end" fill="${options.metaColor}" font-family="system-ui,sans-serif" font-size="11">${escapeXml(timestamp)}</text></g>`
      : "";
    const titleMarkup = track.url && /^https:\/\/(?:musicbrainz\.org|listenbrainz\.org)\//.test(track.url)
      ? `<a href="${escapeXml(track.url)}"><text x="${textX}" y="${y + 23}" fill="${options.textColor}" font-family="system-ui,sans-serif" font-size="14" font-weight="600">${escapeXml(rank + title)}</text></a>${indicator}`
      : `<text x="${textX}" y="${y + 23}" fill="${options.textColor}" font-family="system-ui,sans-serif" font-size="14" font-weight="600">${escapeXml(rank + title)}</text>${indicator}`;
    const tooltip = escapeXml([track.title, track.artist, track.album].filter(Boolean).join(" · "));
    return `<g><title>${tooltip}</title>${artMarkup}${titleMarkup}<text x="${textX}" y="${y + 41}" fill="${options.artistColor}" font-family="system-ui,sans-serif" font-size="12">${escapeXml(metadata)}</text>${timeMarkup}<line x1="${horizontalPadding}" y1="${y + rowHeight - 1}" x2="${options.width - horizontalPadding}" y2="${y + rowHeight - 1}" stroke="${options.dividerColor}"/></g>`;
  }).join("");
  const profile = (options.showUsername || options.showPicture) && (options.profile === "footer-left" || options.profile === "footer-right")
    ? `${options.showPicture ? renderAvatar(options.profile === "footer-left" ? 28 : options.width - 28, height - 16, options.metaColor) : ""}${options.showUsername ? `<text x="${options.profile === "footer-left" ? (options.showPicture ? 44 : 20) : (options.showPicture ? options.width - 44 : options.width - 20)}" y="${height - 12}" text-anchor="${options.profile === "footer-left" ? "start" : "end"}" fill="${options.metaColor}" font-family="system-ui,sans-serif" font-size="11">@${escapeXml(options.user)}</text>` : ""}`
    : "";
  const wave = options.footer === "wave"
    ? `<path d="M20 ${height - 17} Q ${options.width * .25} ${height - 29} ${options.width * .5} ${height - 17} T ${options.width - 20} ${height - 17}" fill="none" stroke="${options.accent}" stroke-opacity=".55" stroke-width="2"/>`
    : "";
  const statsMarkup = options.stats === "off" || statItems.length === 0
    ? ""
    : options.stats === "compact"
      ? `<text x="${options.width / 2}" y="${height - footerHeight + 18}" text-anchor="middle" fill="${options.metaColor}" font-family="system-ui,sans-serif" font-size="11">${statItems.map((item) => `${formatCount(item.value)} ${item.label.toLowerCase()}`).join(" · ")}</text>`
      : statItems.map((item, index) => {
          const { label, value } = item;
          const x = options.stats === "block-center"
            ? options.width * ((index + 0.5) / statItems.length)
            : 24 + index * Math.max(90, (options.width - 48) / statItems.length);
          return `<g><text x="${x}" y="${height - footerHeight + 20}" text-anchor="${options.stats === "block-center" ? "middle" : "start"}" fill="${options.textColor}" font-family="system-ui,sans-serif" font-size="14" font-weight="600">${formatCount(value)}</text><text x="${x}" y="${height - footerHeight + 37}" text-anchor="${options.stats === "block-center" ? "middle" : "start"}" fill="${options.metaColor}" font-family="system-ui,sans-serif" font-size="10">${label}</text></g>`;
        }).join("");
  const autoStyles = options.theme === "auto"
    ? `<style>:root{--widget-bg:#151b23;--widget-text:#e9eef5;--widget-artist:#9fadbd;--widget-meta:#7d8b9c;--widget-accent:#58a6ff;--widget-border:#2a323d;--widget-divider:#232b36;--widget-placeholder:#1d242e;--widget-placeholder-ink:#435060}@media(prefers-color-scheme:light){:root{--widget-bg:#ffffff;--widget-text:#1f2328;--widget-artist:#59636e;--widget-meta:#818b98;--widget-accent:#0969da;--widget-border:#d0d7de;--widget-divider:#eaeef2;--widget-placeholder:#eaeef2;--widget-placeholder-ink:#c8d1da}}</style>`
    : "";
  const motionStyles = tracks.some((track) => track.nowPlaying)
    ? `<style>@keyframes music-eq{from{transform:scaleY(.35)}to{transform:scaleY(1)}}.music-eq{transform-box:fill-box;transform-origin:center bottom;animation:music-eq .9s ease-in-out infinite alternate}@media(prefers-reduced-motion:reduce){.music-eq{animation:none}}</style>`
    : "";
  const header = options.showHeader
    ? `<text x="20" y="31" fill="${options.textColor}" font-family="system-ui,sans-serif" font-size="17" font-weight="700">${escapeXml(titleText)}</text>${options.profile === "header" ? `${options.showPicture ? renderAvatar(options.width - 22, 24, options.metaColor) : ""}${options.showUsername ? `<text x="${options.width - (options.showPicture ? 38 : 20)}" y="28" text-anchor="end" fill="${options.metaColor}" font-family="system-ui,sans-serif" font-size="11">@${escapeXml(options.user)}</text>` : ""}` : `<text x="${options.width - 20}" y="30" text-anchor="end" fill="${options.metaColor}" font-family="system-ui,sans-serif" font-size="11">${escapeXml(provider)}</text>`}`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${options.width}" height="${height}" viewBox="0 0 ${options.width} ${height}" role="img" aria-label="${escapeXml(titleText)}"><title>${escapeXml(titleText)}</title>${autoStyles}${motionStyles}<rect x=".5" y=".5" width="${options.width - 1}" height="${height - 1}" rx="${options.radius}" fill="${options.background}" stroke="${options.borderColor}"/>${header}${rows}${statsMarkup}${wave}${profile}</svg>`;
}

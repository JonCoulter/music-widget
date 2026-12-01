import { describe, expect, it } from "vitest";
import { parseOptions } from "../src/options";
import { renderCard } from "../src/render";

const options = (query = "") => parseOptions(new URL(`https://example.test/svg?user=tester&mode=history${query}`));

describe("widget renderer", () => {
  it("renders the compact default geometry and safe links", () => {
    const svg = renderCard(options(), [{
      title: "A very long track title that should be shortened",
      artist: "Artist & Friends",
      album: "Album",
      url: "https://musicbrainz.org/recording/example",
      nowPlaying: false
    }], "listenbrainz", () => undefined);

    expect(svg).toContain('width="400"');
    expect(svg).toContain('aria-label="Recently Played"');
    expect(svg).toContain("Artist &amp; Friends");
    expect(svg).toContain("…");
    expect(svg).toContain('href="https://musicbrainz.org/recording/example"');
  });

  it("removes the artwork tile and aligns text to the card edge", () => {
    const svg = renderCard(options("&art=0"), [{
      title: "Track",
      artist: "Artist",
      album: "",
      nowPlaying: false
    }], "listenbrainz", () => undefined);

    expect(svg).not.toContain("♫");
    expect(svg).toContain('x="16" y="67"');
  });

  it("includes auto-theme and reduced-motion styles", () => {
    const svg = renderCard(options("&theme=auto"), [{
      title: "Track",
      artist: "Artist",
      album: "",
      nowPlaying: true
    }], "listenbrainz", () => undefined);

    expect(svg).toContain("prefers-color-scheme");
    expect(svg).toContain("prefers-reduced-motion");
    expect(svg).toContain("music-eq");
  });
});

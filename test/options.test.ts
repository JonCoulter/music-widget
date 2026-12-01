import { describe, expect, it } from "vitest";
import { parseOptions } from "../src/options";

describe("parseOptions", () => {
  it("uses ListenBrainz and clamps unsafe values", () => {
    const options = parseOptions(new URL("https://example.test/svg?user=joncoulter&limit=99&width=1"));
    expect(options.source).toBe("listenbrainz");
    expect(options.limit).toBe(10);
    expect(options.width).toBe(280);
  });

  it("accepts provider and validated colors", () => {
    const options = parseOptions(new URL("https://example.test/svg?source=lastfm&accent=22cc88"));
    expect(options.source).toBe("lastfm");
    expect(options.accent).toBe("#22cc88");
  });
});

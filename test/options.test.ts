import { describe, expect, it } from "vitest";
import { parseOptions } from "../src/options";

describe("parseOptions", () => {
  it("uses ListenBrainz and clamps unsafe values", () => {
    const options = parseOptions(new URL("https://example.test/svg?user=joncoulter&limit=99&width=1"));
    expect(options.limit).toBe(10);
    expect(options.width).toBe(260);
  });

  it("accepts validated colors", () => {
    const options = parseOptions(new URL("https://example.test/svg?accent=22cc88"));
    expect(options.accent).toBe("#22cc88");
  });

  it("accepts scrobcrd-style content modes and ranges", () => {
    const options = parseOptions(new URL("https://example.test/svg?mode=list&range=3month"));
    expect(options.mode).toBe("list");
    expect(options.range).toBe("3month");
  });

  it("accepts automatic system theme", () => {
    expect(parseOptions(new URL("https://example.test/svg?theme=auto")).theme).toBe("auto");
  });
});

import { describe, expect, it } from "vitest";
import { isGoogleHosted } from "./googleHostedAvatar";

describe("Google avatar URL allowlist", () => {
  it.each([
    "https://lh3.googleusercontent.com/a/photo",
    "https://googleusercontent.com/a/photo",
    "https://lh3.ggpht.com/a/photo",
    "https://lh3.google.com/a/photo",
  ])("recognizes a valid Google URL: %s", url => expect(isGoogleHosted(url)).toBe(true));

  it.each([
    "https://evilgoogleusercontent.com/photo",
    "https://evilggpht.com/photo",
    "https://googleusercontent.com.evil.example/photo",
    "https://ggpht.com@evil.example/photo",
    "https://user@lh3.googleusercontent.com/photo",
    "http://lh3.googleusercontent.com/photo",
    "not a URL",
  ])("rejects an untrusted URL: %s", url => expect(isGoogleHosted(url)).toBe(false));
});

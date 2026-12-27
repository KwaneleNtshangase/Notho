/** Accept only HTTPS image URLs on Google's avatar-hosting domains. */
export function isGoogleHosted(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname;
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return false;
    return host === "lh3.google.com" ||
      ["googleusercontent.com", "ggpht.com"].some(domain =>
        host === domain || host.endsWith("." + domain));
  } catch {
    return false;
  }
}

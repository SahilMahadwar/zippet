export function faviconUrl(url: string, size = 64): string | null {
  const hostname = hostnameOf(url);
  if (!hostname) return null;

  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=${size}`;
}

export function hostLabel(url: string): string {
  const hostname = hostnameOf(url);
  if (!hostname) return url;

  return hostname.startsWith("www.") ? hostname.slice(4) : hostname;
}

function hostnameOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

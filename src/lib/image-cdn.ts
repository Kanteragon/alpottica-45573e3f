/**
 * Routes public storage images through a free caching CDN (wsrv.nl) that
 * resizes and converts to WebP. Storage is hit once per image; later
 * visitors are served from the CDN cache, saving bandwidth quota.
 */
export function cdnImage(url: string | null | undefined, width = 800, quality = 75): string {
  if (!url) return "";
  if (!/^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/(public|sign)\//.test(url)) return url;
  if (/\.gif(\?|$)/i.test(url)) return url;
  const params = new URLSearchParams({ url, w: String(width), output: "webp", q: String(quality), we: "" });
  return `https://wsrv.nl/?${params.toString()}`;
}

/** Fallback to the original URL if the CDN fails. */
export function cdnFallback(original: string) {
  return (e: { currentTarget: HTMLImageElement }) => {
    const img = e.currentTarget;
    if (original && img.src !== original) img.src = original;
  };
}

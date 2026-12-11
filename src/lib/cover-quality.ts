/** Rewrites known catalogue cover URLs to their higher-resolution variant. */
export function hiResCover(url: string): string {
  let out = url.replace(/^http:\/\//, "https://");
  // Open Library: -S / -M -> -L
  out = out.replace(/(covers\.openlibrary\.org\/b\/[^/]+\/[^-]+)-[SM]\.jpg/, "$1-L.jpg");
  // Google Books: bigger zoom, no page-curl effect
  if (/books\.google|googleusercontent/.test(out)) {
    out = out.replace(/([?&])zoom=\d/, "$1zoom=2").replace(/&edge=curl/, "");
  }
  return out;
}

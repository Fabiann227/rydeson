/**
 * CSRF layer 1 (architecture section 10): a state-changing request must come from this
 * application's own origin, compared exactly. The company's other sites are siblings under
 * the same registrable domain (`rydeson.tech` at the apex, Rydesea at `sea.rydeson.tech`), so
 * a browser counts them as "same site": it sends `SameSite=Lax` cookies with their requests
 * and reports `Sec-Fetch-Site: same-site`. Neither is relied on; only this exact origin passes.
 *
 * A missing `Origin` is rejected: browsers always send it on non-GET fetches.
 */
export function isSameOriginRequest(headers: Headers, appOrigin: string): boolean {
  if (headers.get('origin') !== appOrigin) {
    return false;
  }
  const fetchSite = headers.get('sec-fetch-site');
  return fetchSite === null || fetchSite === 'same-origin';
}

/** CSRF layer 2: a cross-origin HTML form cannot send this content type. */
export function isJsonContentType(headers: Headers): boolean {
  const contentType = headers.get('content-type') ?? '';
  return contentType.split(';')[0].trim().toLowerCase() === 'application/json';
}

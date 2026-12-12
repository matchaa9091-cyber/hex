// Pre-submission indexability audit for GSC.
// Checks every URL in the live sitemap for HTTP 200 (no redirects), robots
// indexability, a required self-referencing canonical, real non-error content,
// and verifies retired/missing URL safeguards.
const BASE_URL = (process.env.AUDIT_BASE_URL || "https://www.hexescortsug.com").replace(/\/$/, "");
const CONCURRENCY = Number(process.env.AUDIT_CONCURRENCY || 4);
const TIMEOUT_MS = 20_000;
const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const ERROR_CONTENT_PATTERNS = [
  /Profile Not Found/i,
  /Oops! Lost in the city\?/i,
  /This page could not be found/i,
  /Application error:\s*a client-side exception/i,
  /We are refreshing this page right now/i,
  /name=["']hex-fallback["']/i,
];

async function fetchWithRetry(url, attempts = 3, redirect = "manual") {
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fetch(url, {
        headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
        redirect,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      if (i === attempts - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (i + 1)));
    }
  }
}

async function audit(url) {
  try {
    const response = await fetchWithRetry(url, 2, "manual");
    const html = await response.text();
    const robots = (html.match(/<meta[^>]*name=["']robots["'][^>]*>/i) || [""])[0];
    const canonical = (html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) || [])[1] || "";
    const noindex = /noindex/i.test(robots) || /noindex/i.test(response.headers.get("x-robots-tag") || "");
    const targetUrl = new URL(url);
    const canonicalUrl = canonical ? new URL(canonical, url) : null;
    const canonicalMissing = !canonical;
    const canonicalMatches = Boolean(
      canonicalUrl &&
      canonicalUrl.origin === targetUrl.origin &&
      canonicalUrl.pathname === targetUrl.pathname
    );
    const fallbackHeader = response.headers.get("x-hex-fallback") || "";
    const errorMatches = ERROR_CONTENT_PATTERNS
      .filter((pattern) => pattern.test(html))
      .map((pattern) => pattern.source);
    if (fallbackHeader === "emergency") errorMatches.push("x-hex-fallback:emergency");

    const words = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean).length;

    return {
      url,
      status: response.status,
      location: response.headers.get("location") || null,
      noindex,
      canonical: canonical || null,
      canonicalMissing,
      canonicalMatches,
      errorMatches,
      words,
    };
  } catch (error) {
    return {
      url,
      status: 0,
      error: String(error),
      noindex: false,
      canonicalMissing: true,
      canonicalMatches: false,
      errorMatches: ["network-error"],
      words: 0,
    };
  }
}

const sitemapResponse = await fetchWithRetry(`${BASE_URL}/sitemap.xml`, 2, "follow");
if (sitemapResponse.status !== 200) {
  console.error(`Failed to fetch sitemap.xml: HTTP ${sitemapResponse.status}`);
  process.exit(1);
}
const sitemap = await sitemapResponse.text();
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim());
const pathsInSitemap = new Set(urls.map((u) => new URL(u).pathname));

const results = [];
let cursor = 0;
async function worker() {
  while (cursor < urls.length) {
    const index = cursor;
    cursor += 1;
    results.push(await audit(urls[index]));
  }
}
await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, worker));

// Temporary recrawl nudge requested by owner: /escorts-in is a 301 -> / but kept in
// sitemap briefly so Google reprocesses the consolidation. Do not allow other redirects.
const allowedRedirectSitemapEntries = new Map([
  ["/escorts-in", { expectedStatus: 301, expectedLocation: "/" }],
]);

const non200 = results.filter((row) => {
  if (row.status === 200) return false;
  const path = new URL(row.url).pathname;
  const allowed = allowedRedirectSitemapEntries.get(path);
  if (!allowed) return true;
  const location = row.location ? new URL(row.location, row.url).pathname : "";
  return row.status !== allowed.expectedStatus || location !== allowed.expectedLocation;
});
const noindex = results.filter((row) => row.noindex);
const missingCanonical = results.filter((row) => row.status === 200 && row.canonicalMissing);
const mismatch = results.filter((row) => row.status === 200 && !row.canonicalMissing && !row.canonicalMatches);
const errorContent = results.filter((row) => row.status === 200 && row.errorMatches.length > 0);
const thin = results.filter((row) => row.status === 200 && row.words < 200);

// Validate consolidated /escorts-in redirects, category-route normalization, and missing-profile behavior.
const guardChecks = [
  { path: "/escorts-in", expectedStatus: [301], expectedLocation: "/" },
  { path: "/escorts-in/kampala", expectedStatus: [301], expectedLocation: "/" },
  { path: "/escorts-in/kisaasi", expectedStatus: [301], expectedLocation: "/" },
  { path: "/vip-escorts-in/kisasi", expectedStatus: [301], expectedLocation: "/vip-escorts-in/kisaasi" },
  { path: "/profile/__missing-profile-audit-check__", expectedStatus: [404, 410] },
];

const guardFailures = [];
for (const guard of guardChecks) {
  const res = await fetchWithRetry(`${BASE_URL}${guard.path}`, 2, "manual");
  const loc = res.headers.get("location");
  const body = await res.text();
  const statusOk = guard.expectedStatus.includes(res.status);
  const locOk = !guard.expectedLocation || loc === guard.expectedLocation || loc === `${BASE_URL}${guard.expectedLocation}`;
  const hasHomepageCanonical = /<link[^>]*rel=["']canonical["'][^>]*href=["']https:\/\/www\.hexescortsug\.com\/?["']/i.test(body);
  if (!statusOk || !locOk || (guard.expectedStatus.includes(404) && hasHomepageCanonical)) {
    guardFailures.push(`${guard.path} -> status=${res.status}, location=${loc}, homepageCanonical=${hasHomepageCanonical}`);
  }
}

// /escorts-in is temporarily allowed as a recrawl nudge (see allowedRedirectSitemapEntries).
const forbiddenInSitemap = ["/escorts-in/kisasi", "/vip-escorts-in/kisasi"].filter((p) =>
  pathsInSitemap.has(p)
);
const allowedRedirectsInSitemap = [...allowedRedirectSitemapEntries.keys()].filter((p) =>
  pathsInSitemap.has(p)
);

const byPath = (rows) => rows.map((row) => new URL(row.url).pathname);
console.log(`Sitemap URLs: ${urls.length}`);
console.log(`HTTP 200: ${results.filter((row) => row.status === 200).length}`);
console.log(`Allowed redirect nudge URLs in sitemap: ${allowedRedirectsInSitemap.length}`, allowedRedirectsInSitemap);
console.log(`Forbidden URLs in sitemap: ${forbiddenInSitemap.length}`, forbiddenInSitemap);
console.log(`Noindex: ${noindex.length}`, byPath(noindex).slice(0, 20));
console.log(`Missing canonical: ${missingCanonical.length}`, byPath(missingCanonical).slice(0, 20));
console.log(`Canonical mismatch: ${mismatch.length}`, byPath(mismatch).slice(0, 20));
console.log(`Error / missing content: ${errorContent.length}`, errorContent.slice(0, 20).map((row) => `${new URL(row.url).pathname} (${row.errorMatches.join(",")})`));
console.log(`Thin (<200 words): ${thin.length}`, byPath(thin).slice(0, 20));
console.log(`Non-200 / network failures: ${non200.length}`, non200.slice(0, 20).map((row) => `${new URL(row.url).pathname} -> ${row.status || row.error}${row.location ? ` (${row.location})` : ""}`));
console.log(`Guard check failures: ${guardFailures.length}`, guardFailures);

const failed =
  urls.length === 0 ||
  forbiddenInSitemap.length > 0 ||
  non200.length > 0 ||
  noindex.length > 0 ||
  missingCanonical.length > 0 ||
  mismatch.length > 0 ||
  errorContent.length > 0 ||
  thin.length > 0 ||
  guardFailures.length > 0;
if (failed) process.exitCode = 1;

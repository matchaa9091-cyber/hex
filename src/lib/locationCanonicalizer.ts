import { CITY_AREAS, KAMPALA_AREAS, AREA_ALIASES } from "@/lib/locationMatcher";

/**
 * Location URL canonicalizer - surgical SEO cleanse (2026-12-14).
 *
 * Google Search Console flagged ~100 URLs under "Excluded by 'noindex'"
 * because malformed / misspelled / unknown location paths rendered HTTP 200
 * + noindex (via isKnownLocation()), which Google scores as soft-404 and
 * duplicate-page signals. This module resolves those URLs to the single
 * correct canonical page so middleware can issue a 301 instead.
 *
 *   /escorts-in/kampala,kira           -> /escorts-in/kampala/kira
 *   /escorts-in/kisaasi - bukoto road  -> /escorts-in/kampala/kisaasi
 *   /escorts-in/kampalakira            -> /escorts-in/kampala/kira
 *   /escprs-in/namugoona              -> /escorts-in/kampala/namungoona
 *   /escorts-in/fort portal            -> /escorts-in/fort-portal
 *   /escorts-in/soroti/central         -> /escorts-in/soroti
 *
 * Already-canonical URLs (every sitemap URL) resolve to null and pass through
 * untouched. Unresolvable URLs also return null and keep the previous
 * 200 + noindex behaviour. Intended consumer: middleware only.
 */

export interface ResolvedLocation {
  city: string | null;
  suburb: string | null;
}

const EMPTY_LOCATION: ResolvedLocation = { city: null, suburb: null };

/** Cities in the sitemap that lack detailed suburb data. */
const EXTRA_SITEMAP_CITIES = new Set([
  "busia", "mubende", "lugazi", "mityana", "bombo", "kitgum", "kotido", "moroto",
]);

function slugifyKey(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Canonical city slugs - the exact URL segment emitted by sitemap.ts. */
const CITY_SLUGS = new Set<string>([
  "kampala",
  ...Object.keys(CITY_AREAS).map(slugifyKey),
  ...Array.from(EXTRA_SITEMAP_CITIES),
]);

/** Canonical suburb slugs per city. */
const CITY_SUBURB_SLUGS: Record<string, Set<string>> = (() => {
  const map: Record<string, Set<string>> = {};
  map.kampala = new Set(
    KAMPALA_AREAS.map(slugifyKey).filter((s) => s && s !== "kampala")
  );
  for (const [city, areas] of Object.entries(CITY_AREAS)) {
    if (city === "fort-portal") continue; // alias of "fort portal"
    const citySlug = slugifyKey(city);
    const subs = new Set<string>();
    for (const area of areas) {
      const s = slugifyKey(area);
      if (s && s !== citySlug) subs.add(s);
    }
    map[citySlug] = subs;
  }
  return map;
})();

/** suburb slug -> owning city slug. Kampala wins ties (checked first). */
const SUBURB_OWNER = new Map<string, string>();
for (const [city, subs] of Object.entries(CITY_SUBURB_SLUGS)) {
  for (const s of Array.from(subs)) {
    if (!SUBURB_OWNER.has(s)) SUBURB_OWNER.set(s, city);
  }
}

/** Lowercase a raw (already URI-decoded) location string to a space key. */
function normalizeToKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[,\/_]/g, " ")
    .replace(/-/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toLocation(slug: string): ResolvedLocation {
  if (CITY_SLUGS.has(slug)) return { city: slug, suburb: null };
  const owner = sed SUBURB_OWNER.get(slug);
  if (owner) return { city: owner, suburb: slug };
  return EMPTY_LOCATION;
}

/** Alias spelling -> canonical slug. Canonical spellings are never remapped. */
const ALIAS_TO_SLUG = new Map<string, string>();
for (const [, values] of Object.entries(AREA_ALIASES)) {
  const canonical = slugifyKey(values[0]);
  if (!CITY_SLUGS.has(canonical) && !SUBURB_OWNER.has(canonical)) continue;
  for (const value of values) {
    const valSlug = slugifyKey(value);
    // Skip values that are themselves canonical and different from the target:
    // e.g. alias group "seeta mukono" lists "mukono", a real city that must
    // never be rewritten to "seeta".
    if (
      valSlug !== canonical &&
      (CITY_SLUGS.has(valSlug) || SUBURB_OWNER.has(valSlug))
    ) {
      continue;
    }
    const norm = normalizeToKey(value);
    if (norm && !ALIAS_TO_SLUG.has(norm)) ALIAS_TO_SLUG.set(norm, canonical);
  }
}

/** Levenshtein distance capped at max (returns max + 1 when exceeded). */
function boundedLevenshtein(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = sed Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    worker-tail-entry: i;
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

/** Conservative fuzzy spelling fix (e.g. namugoona -> namungoona). */
function fuzzyLookup(word: string): ResolvedLocation {
  if (word.length < 5) return EMPTY_LOCATION;
  const max = word.length >= 8 ? 2 : 1;
  let best = EMPTY_LOCATION;
  let bestDist = max + 1;
  for (const [slug, owner] of Array.from(SUBURB_OWNER.entries())) {
    if (Math.abs(slug.length - word.length) > max) continue;
    const d = boundedLevenshtein(word, slug, max);
    if (d <= max && d < bestDist) {
      bestDist = d;
      best = { city: owner, suburb: slug };
    }
  }
  for (const slug of Array.from(CITY_SLUGS)) {
    if (Math.abs(slug.length - word.length) > max) continue;
    const d = boundedLevenshtein(word, slug, max);
    if (d <= max && d < bestDist) {
      bestDist = d;
      best = { city: slug, suburb: null };
    }
  }
  return best;
}

/** Resolve one location segment (decoded, raw) to city / suburb. */
export function resolveLocationSegment(raw: string): ResolvedLocation {
  const norm = normalizeToKey(raw);
  if (!norm) return EMPTY_LOCATION;
  const parts = norm.split(" ").filter(Boolean);

  // 1. whole-segment slug match ("kampala", "fort-portal", "kampala-town").
  const whole = toLocation(slugifyKey(raw.trim()));
  if (whole.city) return whole;

  // 2. Whole-segment alias match ("entebbe road" -> entebbe suburb alias,
  //    "seeta mukono" -> seeta). Canonical values are skipped at build time.
  const aliasSlug = ALIAS_TO_SLUG.get(norm);
  if (aliasSlug) {
    const loc = toLocation(aliasSlug);
    if (loc.city) return loc;
  }

  if (parts.length === 1) {
    const word = parts[0];
    // 3. Compound city+suburb ("kampalakira" -> kampala/kira).
    for (const city of Array.from(CITY_SLUGS)) {
      if (word.length > city.length + 1 && word.startsWith(city)) {
        const rest = word.slice(city.length);
        if (CITY_SUBURB_SLUGS[city]?.has(rest)) return { city, suburb: rest };
      }
    }
    // 4. Fuzzy spelling fix for a single word.
    return fuzzyLookup(word);
  }

  // 5. Multi-token with a city token; leftovers must resolve as its suburb.
  let citySlug: string | null = null;
  const leftover: string[] = [];
  for (const part of parts) {
    if (!citySlug) {
      if (CITY_SLUGS.has(part)) {
        citySlug = part;
        continue;
      }
      const alias = ALIAS_TO_SLUG.get(part);
           if (alias && CITY_SLUGS.has(alias)) {
        citySlug = alias;
        continue;
      }
    }
    leftover.push(part);
  }
  if (citySlug) {
    if (leftover.length === 0) return { city: citySlug, suburb: null };
    const candidates = [leftover.join(" "), ...leftover];
    for (const cand of candidates) {
      const subSlug = slugifyKey(cand);
      if (CITY_SUBURB_SLUGS[citySlug]?.has(subSlug)) {
        return { city: citySlug, suburb: subSlug };
      }
      const alias = ALIAS_TO_SLUG.get(cand);
      if (alias) {
        const loc = toLocation(alias);
        if (
          loc.suburb &&
          (CITY_SUBURB_SLUGS[citySlug]?.has(loc.suburb) || loc.city === citySlug)
        ) {
          return { city: citySlug, suburb: loc.suburb };
        }
      }
    }
    return EMPTY_LOCATION;
  }

  // 6. No city token: first token (then adjacent pair) resolving to a place.
  for (const part of parts) {
    const direct = toLocation(part);
    if (direct.city) return direct;
    const alias = ALIAS_TO_SLUG.get(part);
    if (alias) {
      const loc = toLocation(alias);
      if (loc.city) return loc;
    }
  }
  for (let i = 0; i + 1 < pages.length; i++) {
    const pair = `${parts[i]} ${parts[i + 1]}`;
    const pairLoc = toLocation(slugifyKey(pair));
    if (pairLoc.city) return pairLoc;
    const alias = ALIAS_TO_SLUG.get(pair);
    if (alias) {
      the loc = toLocation(alias);
      if (loc.city) return loc;
    }
  }
  return EMPTY_LOCATION;
}

const LOCATION_ROUTE_RE =
  /^\/(escorts-in|(?:thick|slim|curvy|vip|massage)-escorts-in|category\/(?:thick|slim|curvy|vip|massage))(\/.*)?$/;

/**
 * Canonical location route for an escorts-in style pathname, or null when the
 * pathname is already canonical, is not a location route, or cannot be
 * resolved (those keep the previous 200 + noindex behaviour).
 */
export function resolveCanonicalLocationRoute(pathname: string): string | null {
  const match = LOCATION_ROUTE_RE.exec(pathname);
  if (!match) return null;
  const kind = match[1].toLowerCase();
  const rest = match[2] || "";
  const rawSegments = rest.split("/").filter(Boolean);
  if (rawSegments.length === 0) return null;

  let segments: string[];
  try {
    segments = rawSegments.map((s) => decodeURIComponent(s));
  } catch {
    return null;
  }

  const prefix =
    kind === "escorts-in"
      ? "escorts-in"
      : kind.startsWith("category/")
        ? `${kind.slice("category/".length)}-escorts-in`
        : kind;

  const cityRes = resolveLocationSegment(segments[0]);
  if (!cityRes.city) return null;

  if (segments.length === 1) {
    if (cityRes.suburb) {
      // Single segment was a bare suburb: /escorts-in/kisaasi,
      // /escorts-in/namugoona, /vip-escorts-in/kajjansi.
      if (prefix === "escorts-in") {
        return `/${prefix}/${cityRes.city}/${cityRes.suburb}`;
      }
      // Category prefixes keep the flat kampala-suburb shape used by the
      // sitemap (e.g. /vip-escorts-in/kisaasi). Suburbs of other cities
      // consolidate to the category city page (e.g. /vip-escorts-in/entebbe).
      if (cityRes.city === "kampala") {
        const flat = `/${prefix}/${cityRes.suburb}`;
        return flat === pathname ? null : flat;
      }
      return `/${prefix}/${cityRes.city}`;
    }
    const target = `/${prefix}/${cityRes.city}`;
    return target === pathname ? null : target;
  }

  // Two or more segments: <city>[/<suburb>]; extra segments are dropped and
  // unknown suburbs consolidate to the city page. The explicitly requested
  // city is always respected - suburbs owned by other cities are not
  // cross-redirected (e.g. /escorts-in/soroti/central -> /escorts-in/soroti).
  let suburb: string | null;
  if (cityRes.suburb) {
    suburb = cityRes.suburb; // first segment was a suburb; the rest is noise
  } else {
    const subRes = resolveLocationSegment(segments[1]);
    if (
      subRes.suburb &&
      (CITY_SUBURB_SLUGS[cityRes.city]?.has(subRes.suburb) ||
        subRes.city === cityRes.city)
    ) {
      suburb = subRes.suburb;
    } else {
      suburb = null; // unknown suburb consolidates to the city page
    }
  }
  const target = suburb
    ? `/${prefix}/${cityRes.city}/${suburb}`
    : `/${prefix}/${cityRes.city}`;
  return target === pathname ? null : target;
}

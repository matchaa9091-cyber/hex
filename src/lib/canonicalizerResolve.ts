import {
  CITY_SLUGS,
  CITY_SUBURB_SLUGS,
  SUBURB_OWNER,
  ALIAS_TO_SLUG,
  EMPTY_LOCATION,
  normalizeToKey,
  toLocation,
  slugifyKey,
  type ResolvedLocation,
} from "@/lib/canonicalizerData";
export type { ResolvedLocation } from "@/lib/canonicalizerData";

/**
 * Location segment + route resolution for the URL canonicalizer.
 * Split from locationCanonicalizer.ts (2026-12-14 SEO cleanse).
 */

/** Levenshtein distance capped at max (returns max + 1 when exceeded). */
function boundedLevenshtein(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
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

  // 1. Whole-segment slug match ("kampala", "fort-portal", "kampala-town").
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
  for (let i = 0; i + 1 < parts.length; i++) {
    const pair = `${parts[i]} ${parts[i + 1]}`;
    const pairLoc = toLocation(slugifyKey(pair));
    if (pairLoc.city) return pairLoc;
    const alias = ALIAS_TO_SLUG.get(pair);
    if (alias) {
      const loc = toLocation(alias);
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

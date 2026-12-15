import { CITY_AREAS, KAMPALA_AREAS, AREA_ALIASES } from "@/lib/locationMatcher";

/**
 * Canonical location tables for the URL canonicalizer.
 * Split from locationCanonicalizer.ts (2026-12-14 SEO cleanse).
 */

export interface ResolvedLocation {
  city: string | null;
  suburb: string | null;
}

export const EMPTY_LOCATION: ResolvedLocation = { city: null, suburb: null };

/** Cities in the sitemap that lack detailed suburb data. */
export const EXTRA_SITEMAP_CITIES = new Set([
  "busia", "mubende", "lugazi", "mityana", "bombo", "kitgum", "kotido", "moroto",
]);

export function slugifyKey(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Canonical city slugs - the exact URL segment emitted by sitemap.ts. */
export const CITY_SLUGS = new Set<string>([
  "kampala",
  ...Object.keys(CITY_AREAS).map(slugifyKey),
  ...Array.from(EXTRA_SITEMAP_CITIES),
]);

/** Canonical suburb slugs per city. */
export const CITY_SUBURB_SLUGS: Record<string, Set<string>> = (() => {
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
export const SUBURB_OWNER = new Map<string, string>();
for (const [city, subs] of Object.entries(CITY_SUBURB_SLUGS)) {
  for (const s of Array.from(subs)) {
    if (!SUBURB_OWNER.has(s)) SUBURB_OWNER.set(s, city);
  }
}

/** Lowercase a raw (already URI-decoded) location string to a space key. */
export function normalizeToKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[,\/_]/g, " ")
    .replace(/-/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function toLocation(slug: string): ResolvedLocation {
  if (CITY_SLUGS.has(slug)) return { city: slug, suburb: null };
  const owner = SUBURB_OWNER.get(slug);
  if (owner) return { city: owner, suburb: slug };
  return EMPTY_LOCATION;
}

/** Alias spelling -> canonical slug. Canonical spellings are never remapped. */
export const ALIAS_TO_SLUG = new Map<string, string>();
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

import { staticProfiles } from "@/data/staticProfiles";
import {
  CITY_AREAS,
  KAMPALA_AREAS,
  locationMatches,
  matchProfilesByLocation,
  normalizeLocation,
} from "@/lib/locationMatcher";
import { fetchAllProfiles } from "@/data/allProfiles";
import { matchesCategory } from "@/lib/listingSchema";
import { getCitySeo } from "@/data/locationSeo";

// Cities that appear in the sitemap but do not yet have detailed suburb data.
const EXTRA_SITEMAP_CITIES = new Set([
  "busia", "mubende", "lugazi", "mityana", "bombo", "kitgum", "kotido", "moroto",
]);

// Real locations already present in the directory, including Greater Kampala
// areas that are not part of the curated suburb lists (for example Kitende).
const STATIC_LOCATION_SLUGS = new Set(
  staticProfiles
    .map((profile) => normalizeLocation(profile.location))
    .filter(Boolean)
    .map((location) => location.replace(/\s+/g, "-"))
);

/**
 * Is this a recognised place in our location taxonomy (city or Kampala area)?
 * This is a *necessary* condition for indexability, but no longer *sufficient*:
 * a recognised place with zero resident profiles is a thin doorway page and must
 * be noindexed (see hasResidentProfiles below).
 */
function isRecognisedPlace(city?: string | null, suburb?: string | null): boolean {
  const normCity = normalizeLocation(city);
  if (!normCity) return false;

  const cityAreas = CITY_AREAS[normCity] || CITY_AREAS[normCity.replace(/\s+/g, "-")];
  const isKampalaArea = KAMPALA_AREAS.some((area) => locationMatches(normCity, area));
  const isStaticLocation = STATIC_LOCATION_SLUGS.has(normCity.replace(/\s+/g, "-"));
  const isKnownCity =
    Boolean(cityAreas) || EXTRA_SITEMAP_CITIES.has(normCity) || isKampalaArea || isStaticLocation;

  const normSuburb = normalizeLocation(suburb);
  if (!normSuburb) return isKnownCity;

  const areas = cityAreas || KAMPALA_AREAS;
  return isKnownCity && areas.some((area) => locationMatches(normSuburb, area));
}

/**
 * Does this location have at least one RESIDENT (non-travel-fallback) profile,
 * optionally of a given category? This is the anti-doorway gate: a page that
 * ranks for "{category} escorts in {city}" but lists zero resident companions is
 * scaled/thin content and must not be indexable.
 *
 * "Resident" is defined by the matcher's directProfiles result — travel/outcall
 * fallbacks (isFallback === true) are deliberately NOT counted, because a page
 * populated only by "escorts available anywhere in Uganda" has no location
 * specificity and duplicates dozens of other pages.
 */
export async function hasResidentProfiles(
  city?: string | null,
  suburb?: string | null,
  category?: string | null
): Promise<boolean> {
  const allProfiles = await fetchAllProfiles();
  const result = matchProfilesByLocation(allProfiles, city, suburb);

  const residents = result.directProfiles;
  if (!residents || residents.length === 0) return false;

  if (!category) return true;

  const cat = category.toLowerCase();
  return residents.some((profile) => matchesCategory(profile, cat));
}

/**
 * Decide whether a location URL is a real, indexable place. A URL is indexable
 * only when BOTH hold:
 *   1. it maps to a recognised place in our taxonomy, AND
 *   2. it has resident profiles (for category pages: resident profiles of that
 *      category).
 *
 * Unknown or resident-less locations still render a usable 200 page (travel/
 * outcall companions) but are marked noindex so they do not create thin
 * duplicate doorway pages in search results.
 */
export async function isKnownLocation(
  city?: string | null,
  suburb?: string | null,
  category?: string | null
): Promise<boolean> {
  if (!isRecognisedPlace(city, suburb)) return false;

  // (2026-12-19) A city page that carries hand-written editorial copy — several
  // paragraphs of real local detail plus FAQs — is NOT a thin doorway page and
  // must stay indexable even when it has no resident profiles yet. Gating it on
  // residents alone deindexed pages that were actively earning traffic
  // (/escorts-in/mbale, /escorts-in/tororo, /escorts-in/lira, ...).
  //
  // The exemption is deliberately narrow: only top-level curated city pages,
  // never suburbs (which have no editorial copy) and never category x city
  // pages (which are the scaled template surface).
  if (!suburb && !category && hasCuratedCityCopy(city)) {
    return true;
  }

  return hasResidentProfiles(city, suburb, category);
}

/**
 * Does this city have hand-written editorial copy in CITY_SEO?
 * Only the 17 curated cities do; everything else falls back to a generated
 * template and must still pass the resident-profile gate.
 */
function hasCuratedCityCopy(city?: string | null): boolean {
  const normCity = normalizeLocation(city);
  if (!normCity) return false;
  const seo = getCitySeo(normCity);
  return Boolean(seo && seo.body && seo.body.length >= 3);
}

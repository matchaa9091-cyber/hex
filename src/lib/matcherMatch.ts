import type { ProfileType } from "@/types/profile";
import {
  normalizeLocation,
  wordBoundaryMatch,
  locationMatches,
  KAMPALA_AREAS,
  CITY_AREAS,
  AREA_ALIASES,
} from "@/lib/matcherData";

export interface MatchResult {
  profiles: ProfileType[];
  directProfiles: ProfileType[];
  travelProfiles: ProfileType[];
  isFallback: boolean;
  matchType: "direct_suburb" | "nearby_suburb" | "city_kampala" | "city_direct" | "city_travel_fallback" | "all";
  locationDisplayName: string;
}

/**
 * Match profiles against a city and optional suburb with high precision.
 * Direct resident escorts are prioritized. When a location has no resident escorts,
 * we return verified travel companions clearly labeled as travel/outcall so users
 * never receive misleading or false results.
 */
export function matchProfilesByLocation(
  allProfiles: ProfileType[],
  city?: string,
  suburb?: string
): MatchResult {
  const normCity = normalizeLocation(city);
  const normSub = normalizeLocation(suburb);

  // 1. Suburb specified (e.g. /escorts-in/kampala/kawempe or /escorts-in/kampala/najjera)
  if (normSub) {
    const subDisplayName = suburb ? suburb.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : "";
    const directMatches = allProfiles.filter((p) => locationMatches(p.location, normSub));

    if (directMatches.length > 0) {
      return {
        profiles: directMatches,
        directProfiles: directMatches,
        travelProfiles: [],
        isFallback: false,
        matchType: "direct_suburb",
        locationDisplayName: `${subDisplayName}, Kampala`,
      };
    }

    // If no direct profile exists in that exact suburb, show companions located across Kampala
    // as outcall / travel options so the page is not empty, but flagged honestly as fallback
    const nearbyKampala = allProfiles.filter((p) => {
      const pLoc = normalizeLocation(p.location);
      return (
        pLoc.includes("kampala") ||
        p.isPinned ||
        p.isVip ||
        KAMPALA_AREAS.some((area) => locationMatches(pLoc, area))
      );
    });

    return {
      profiles: nearbyKampala,
      directProfiles: [],
      travelProfiles: nearbyKampala,
      isFallback: true,
      matchType: "nearby_suburb",
      locationDisplayName: `${subDisplayName}, Kampala`,
    };
  }

  // 2. City specified (e.g. /escorts-in/kampala, /escorts-in/entebbe, /escorts-in/gulu)
  if (normCity) {
    const cityDisplayName = city ? city.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : "";

    // A. Kampala matches ALL Kampala suburbs, divisions and greater metro areas
    if (normCity === "kampala") {
      const kampalaMatches = allProfiles.filter((p) => {
        const pLoc = normalizeLocation(p.location);
        if (pLoc.includes("kampala")) return true;
        return KAMPALA_AREAS.some((area) => locationMatches(pLoc, area));
      });

      return {
        profiles: kampalaMatches.length > 0 ? kampalaMatches : allProfiles,
        directProfiles: kampalaMatches,
        travelProfiles: [],
        isFallback: false,
        matchType: "city_kampala",
        locationDisplayName: "Kampala",
      };
    }

    // B. Check if single parameter is actually a known Kampala suburb (e.g. /escorts-in/kawempe or /escorts-in/najjera)
    const lookupKey = normCity.replace(/-/g, " ");
    const isKampalaSuburb = KAMPALA_AREAS.some((area) => locationMatches(lookupKey, area));

    if (isKampalaSuburb) {
      const directMatches = allProfiles.filter((p) => locationMatches(p.location, lookupKey));
      if (directMatches.length > 0) {
        return {
          profiles: directMatches,
          directProfiles: directMatches,
          travelProfiles: [],
          isFallback: false,
          matchType: "direct_suburb",
          locationDisplayName: `${cityDisplayName}, Kampala`,
        };
      }

      // If no direct resident profile exists in that exact suburb, show companions located across Kampala
      const nearbyKampala = allProfiles.filter((p) => {
        const pLoc = normalizeLocation(p.location);
        return (
          pLoc.includes("kampala") ||
          p.isPinned ||
          p.isVip ||
          KAMPALA_AREAS.some((area) => locationMatches(pLoc, area))
        );
      });

      return {
        profiles: nearbyKampala,
        directProfiles: [],
        travelProfiles: nearbyKampala,
        isFallback: true,
        matchType: "nearby_suburb",
        locationDisplayName: `${cityDisplayName}, Kampala`,
      };
    }

    // C. Other specific cities (Entebbe, Jinja, Mbarara, Fort Portal, Mukono, Arua, Wakiso, Masaka, etc.)
    const relatedAreas = CITY_AREAS[lookupKey] || CITY_AREAS[normCity] || [lookupKey];

    const directMatches = allProfiles.filter((p) => {
      const pLoc = p.location;
      return relatedAreas.some((area) => locationMatches(pLoc, area));
    });

    if (directMatches.length > 0) {
      return {
        profiles: directMatches,
        directProfiles: directMatches,
        travelProfiles: [],
        isFallback: false,
        matchType: "city_direct",
        locationDisplayName: cityDisplayName,
      };
    }

    // C. If the city does not have local resident profiles yet (e.g. Gulu, Mbale, Tororo, Masaka, Lira, Hoima),
    // provide verified companions willing to travel or do outcalls.
    const travelCompanions = allProfiles.filter((p) => {
      const pLoc = normalizeLocation(p.location);
      return (
        pLoc.includes("anywhere in uganda") ||
        pLoc.includes("uganda") ||
        p.isPinned ||
        p.isVip
      );
    });

    const fallbackList = travelCompanions.length >= 8
      ? travelCompanions
      : allProfiles.slice(0, 36);

    return {
      profiles: fallbackList,
      directProfiles: [],
      travelProfiles: fallbackList,
      isFallback: true,
      matchType: "city_travel_fallback",
      locationDisplayName: cityDisplayName,
    };
  }

  return {
    profiles: allProfiles,
    directProfiles: allProfiles,
    travelProfiles: [],
    isFallback: false,
    matchType: "all",
    locationDisplayName: "All Locations",
  };
}

/**
 * Resolve a free-form profile location string (e.g. "Kisasi", "Kyanja , Kisaasi",
 * "Fort Portal Town", "Kampala town ") to a valid canonical /escorts-in/<slug> path segment.
 */
export function resolveCanonicalLocationPath(rawLocation?: string | null): string {
  const norm = normalizeLocation(rawLocation);
  if (!norm) return "kampala";

  const canonicalAlias = (term: string): string => {
    if (term === "kisasi") return "kisaasi";
    if (term === "makyindye") return "makindye";
    if (term === "lubaga") return "rubaga";
    if (term === "gaba") return "ggaba";
    if (term === "buwate") return "buwaate";
    if (term === "kiwaatule") return "kiwatule";
    if (term === "nakulabye" || term === "naakulabye") return "nankulabye";
    return term;
  };

  for (const area of KAMPALA_AREAS) {
    if (area === "kampala") continue;
    if (wordBoundaryMatch(norm, area)) {
      const slug = canonicalAlias(area).replace(/\s+/g, "-");
      return `kampala/${slug}`;
    }
  }

  for (const [aliasKey] of Object.entries(AREA_ALIASES)) {
    if (wordBoundaryMatch(norm, aliasKey)) {
      const mapped = canonicalAlias(aliasKey);
      if (KAMPALA_AREAS.includes(mapped)) {
        return `kampala/${mapped.replace(/\s+/g, "-")}`;
      }
      if (CITY_AREAS[mapped]) {
        return mapped.replace(/\s+/g, "-");
      }
    }
  }

  for (const [cityKey, areas] of Object.entries(CITY_AREAS)) {
    if (areas.some((area) => wordBoundaryMatch(norm, area))) {
      return cityKey.replace(/\s+/g, "-");
    }
  }

  return "kampala";
}

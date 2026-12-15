/**
 * Location matcher hub: re-exports the split modules so every existing
 * `@/lib/locationMatcher` import keeps working unchanged.
 * (2026-12-14 SEO cleanse: split into matcherData / matcherMatch.)
 */
export {
  normalizeLocation,
  wordBoundaryMatch,
  locationMatches,
  KAMPALA_DIVISIONS,
  KAMPALA_AREAS,
  CITY_AREAS,
  AREA_ALIASES,
} from "@/lib/matcherData";
export {
  matchProfilesByLocation,
  resolveCanonicalLocationPath,
} from "@/lib/matcherMatch";
export type { MatchResult } from "@/lib/matcherMatch";

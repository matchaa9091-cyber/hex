"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MapPin, Search, X, Flame, Star } from "lucide-react";
import { ProfileCard } from "@/components/profiles/ProfileCard";
import { locationMatches } from "@/lib/locationMatcher";
import type { ProfileType } from "@/types/profile";

export interface HubCity {
  slug: string;
  name: string;
}

interface Group {
  slug: string;
  name: string;
  href: string;
  profiles: ProfileType[];
}

interface LocationProfilesHubProps {
  profiles: ProfileType[];
  cities: HubCity[];
}

const KAMPALA = "kampala";
const INITIAL_PER_GROUP = 8;
const PAGE_STEP = 12;
const HIGHLIGHT_LIMIT = 8;

/**
 * Resolve the first hub group a profile belongs to. Kampala claims its
 * divisions and suburbs first so a Kawempe or Kasubi listing appears under
 * Kampala rather than being counted twice.
 */
function resolveGroupSlug(location: string | undefined, cities: HubCity[]): string {
  if (!location) return "";
  if (locationMatches(location, KAMPALA)) return KAMPALA;
  for (const city of cities) {
    const target = city.slug === "fort-portal" ? "fort portal" : city.slug.replace(/-/g, " ");
    if (locationMatches(location, target)) return city.slug;
  }
  return "";
}

function rankedGroups(profiles: ProfileType[], cities: HubCity[]): Group[] {
  const buckets = new Map<string, ProfileType[]>();
  for (const profile of profiles) {
    const slug = resolveGroupSlug(profile.location, cities);
    if (!slug) continue;
    const bucket = buckets.get(slug);
    if (bucket) bucket.push(profile);
    else buckets.set(slug, [profile]);
  }

  const bySlug = new Map(cities.map((city) => [city.slug, city]));
  const groups: Group[] = [];

  const kampala = buckets.get(KAMPALA);
  if (kampala?.length) {
    groups.push({
      slug: KAMPALA,
      name: "Kampala",
      href: "/escorts-in/kampala",
      profiles: kampala,
    });
  }

  for (const city of cities) {
    if (city.slug === KAMPALA) continue;
    const bucket = buckets.get(city.slug);
    if (!bucket?.length) continue;
    groups.push({
      slug: city.slug,
      name: city.name,
      href: `/escorts-in/${city.slug}`,
      profiles: bucket,
    });
  }

  for (const [slug, bucket] of Array.from(buckets.entries())) {
    if (bySlug.has(slug)) continue;
    if (!bucket.length) continue;
    groups.push({
      slug,
      name: slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      href: `/escorts-in/${slug}`,
      profiles: bucket,
    });
  }

  return groups;
}

export function LocationProfilesHub({ profiles, cities }: LocationProfilesHubProps) {
  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("all");

  const groups = useMemo(() => rankedGroups(profiles, cities), [profiles, cities]);
  const [visibleByGroup, setVisibleByGroup] = useState<Record<string, number>>({});

  const normalizedQuery = query.trim().toLowerCase();

  // Recommended (boosted) and VIP highlights sit directly below the search box
  // and above the location-grouped listings, so the hub opens with the
  // promoted profiles before the per-city breakdown.
  const recommended = useMemo(
    () => profiles.filter((p) => p.isBoosted).slice(0, HIGHLIGHT_LIMIT),
    [profiles]
  );
  const vip = useMemo(
    () =>
      profiles
        .filter((p) => (p.isVip || p.isPinned) && !p.isBoosted)
        .slice(0, HIGHLIGHT_LIMIT),
    [profiles]
  );

  const filteredGroups = useMemo(() => {
    return groups
      .filter((group) => cityFilter === "all" || group.slug === cityFilter)
      .map((group) => {
        if (!normalizedQuery) return group;
        const matches = group.profiles.filter((profile) => {
          const haystack = `${profile.name} ${profile.location} ${profile.shortBio || ""} ${
            (profile.services || []).join(" ")
          }`.toLowerCase();
          return haystack.includes(normalizedQuery);
        });
        return { ...group, profiles: matches };
      })
      .filter((group) => group.profiles.length > 0);
  }, [groups, cityFilter, normalizedQuery]);

  const totalShown = filteredGroups.reduce((sum, group) => sum + group.profiles.length, 0);

  return (
    <section aria-labelledby="hub-profiles-heading" className="mb-12">
      <div className="mb-6">
        <h2 id="hub-profiles-heading" className="text-lg sm:text-xl font-bold text-white mb-1">
          Browse companions by location
        </h2>
        <p className="text-xs sm:text-sm text-gray-400 mb-4">
          Profiles are grouped by where the companion is based, starting with Kampala.
          Use the search box to filter by name, area or service.
        </p>

        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search companions or areas…"
              aria-label="Search companions"
              className="w-full rounded-xl border border-gray-800 bg-gray-950/80 py-2.5 pl-9 pr-9 text-sm text-gray-100 placeholder:text-gray-500 focus:border-pink-500/50 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-gray-800 bg-gray-950/80 px-3 py-2 text-sm text-gray-300">
            <MapPin className="h-4 w-4 text-pink-400" />
            <span className="sr-only sm:not-sr-only text-xs text-gray-500">Location</span>
            <select
              value={cityFilter}
              onChange={(event) => setCityFilter(event.target.value)}
              aria-label="Filter by location"
              className="bg-transparent text-sm text-gray-100 focus:outline-none"
            >
              <option value="all" className="bg-gray-950">All locations</option>
              {groups.map((group) => (
                <option key={group.slug} value={group.slug} className="bg-gray-950">
                  {group.name} ({group.profiles.length})
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="mt-3 text-xs text-gray-500" aria-live="polite">
          {totalShown} {totalShown === 1 ? "profile" : "profiles"} in {filteredGroups.length}{" "}
          {filteredGroups.length === 1 ? "location" : "locations"}
        </p>
      </div>

      {recommended.length > 0 && (
        <section aria-labelledby="hub-recommended" className="mb-10">
          <div className="mb-4 flex items-center gap-2">
            <Flame className="h-4 w-4 text-rose-400 fill-rose-400" />
            <h3 id="hub-recommended" className="text-base sm:text-lg font-bold text-white">
              Recommended escorts
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {recommended.map((profile) => (
              <ProfileCard key={`recommended-${profile.id}`} profile={profile} />
            ))}
          </div>
        </section>
      )}

      {vip.length > 0 && (
        <section aria-labelledby="hub-vip" className="mb-10">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-yellow-400 fill-yellow-400" />
              <h3 id="hub-vip" className="text-base sm:text-lg font-bold text-white">
                VIP escorts
              </h3>
            </div>
            <Link
              href="/vip"
              prefetch={false}
              className="text-xs font-semibold text-amber-400 hover:text-amber-300"
            >
              See all VIP escorts →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {vip.map((profile) => (
              <ProfileCard key={`vip-${profile.id}`} profile={profile} />
            ))}
          </div>
        </section>
      )}

      {filteredGroups.length === 0 ? (
        <p className="rounded-xl border border-gray-800 bg-gray-950/60 p-6 text-center text-sm text-gray-400">
          No profiles match that search. Try a different name, area or clear the filter.
        </p>
      ) : (
        <div className="space-y-12">
          {filteredGroups.map((group, index) => {
            const visible = visibleByGroup[group.slug] ?? INITIAL_PER_GROUP;
            const shown = group.profiles.slice(0, visible);
            const hasMore = visible < group.profiles.length;
            return (
              <div key={group.slug} id={`hub-${group.slug}`}>
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white">
                      {index === 0 ? "Kampala Escorts" : `Escorts in ${group.name}`}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {group.profiles.length}{" "}
                      {group.profiles.length === 1 ? "companion" : "companions"} based in {group.name}
                    </p>
                  </div>
                  <Link
                    href={group.href}
                    prefetch={false}
                    className="shrink-0 text-xs font-semibold text-pink-400 hover:text-pink-300"
                  >
                    View {group.name} page →
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                  {shown.map((profile) => (
                    <ProfileCard key={`${group.slug}-${profile.id}`} profile={profile} />
                  ))}
                </div>

                {hasMore && (
                  <div className="mt-5 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleByGroup((prev) => ({
                          ...prev,
                          [group.slug]: Math.min(
                            group.profiles.length,
                            (prev[group.slug] ?? INITIAL_PER_GROUP) + PAGE_STEP
                          ),
                        }))
                      }
                      className="rounded-full border border-pink-500/40 bg-pink-500/10 px-5 py-2 text-xs font-semibold text-pink-300 transition-colors hover:bg-pink-500/20"
                    >
                      View more profiles in {group.name}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-10 border-t border-gray-900/50 pt-6">
        <Link
          href="/"
          prefetch={false}
          className="text-xs font-semibold text-pink-400 hover:text-pink-300"
        >
          ← Back to the homepage
        </Link>
      </div>
    </section>
  );
}

export default LocationProfilesHub;

import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { fetchAllProfiles, getGlobalShuffleSeed } from "@/data/allProfiles";
import { CITY_SEO } from "@/data/locationSeo";
import { KAMPALA_AREAS, locationMatches } from "@/lib/locationMatcher";
import { categoryPath, CATEGORY_SLUGS } from "@/data/categorySeo";
import { LocationProfilesHub } from "@/components/LocationProfilesHub";
import { ProfileCard } from "@/components/profiles/ProfileCard";
import { getProfileType } from "@/lib/profile-type";
import type { ProfileType } from "@/types/profile";

// /escorts-in is the national LOCATION INDEX hub: it exists to route visitors
// (and crawlers) to the city and neighbourhood pages. It is deliberately NOT a
// second copy of the homepage listing grid — that duplication was the only
// part of the 2026-12-12 redirect rationale that was ever valid, and it is
// fixed here by differentiation rather than by deletion.

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Escorts in Uganda — Browse by City & Neighbourhood | Hex Escorts UG",
  description:
    "Every Ugandan city and Kampala neighbourhood we cover, in one index. Pick a location to see verified companions based there — Kampala, Entebbe, Jinja, Mbarara, Gulu, Mukono and more.",
  alternates: {
    canonical: "https://www.hexescortsug.com/escorts-in",
  },
  openGraph: {
    title: "Escorts in Uganda — Browse by City & Neighbourhood",
    description:
      "The full location index for Hex Escorts UG: Kampala neighbourhoods, greater Kampala towns and every regional city we cover.",
    url: "https://www.hexescortsug.com/escorts-in",
    siteName: "Hex Escorts Uganda",
    type: "website",
  },
  robots: { index: true, follow: true },
};

// Curated city order — mirrors CITY_SEO so every listed city has real editorial
// copy on its own page rather than an empty template.
const CITY_ORDER: { slug: string; name: string }[] = [
  { slug: "kampala", name: "Kampala" },
  { slug: "entebbe", name: "Entebbe" },
  { slug: "mukono", name: "Mukono" },
  { slug: "jinja", name: "Jinja" },
  { slug: "mbarara", name: "Mbarara" },
  { slug: "gulu", name: "Gulu" },
  { slug: "fort-portal", name: "Fort Portal" },
  { slug: "masaka", name: "Masaka" },
  { slug: "mbale", name: "Mbale" },
  { slug: "tororo", name: "Tororo" },
  { slug: "arua", name: "Arua" },
  { slug: "wakiso", name: "Wakiso" },
  { slug: "lira", name: "Lira" },
  { slug: "hoima", name: "Hoima" },
  { slug: "kasese", name: "Kasese" },
  { slug: "soroti", name: "Soroti" },
  { slug: "kabale", name: "Kabale" },
];

// Kampala neighbourhoods that actually hold resident profiles. Kept short on
// purpose: this is a navigation index, not a link matrix.
const KAMPALA_NEIGHBOURHOODS = [
  "kololo", "nakasero", "ntinda", "bugolobi", "kisaasi", "muyenga", "munyonyo",
  "makindye", "kasubi", "kawempe", "kyanja", "namasuba", "mengo", "rubaga",
  "old kampala", "namugongo", "kiwatule", "makere", "bukoto", "kitende",
];

function titleCase(value: string) {
  return value
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default async function EscortsInHubPage() {
  let profiles: ProfileType[] = [];
  const seed = getGlobalShuffleSeed();
  try {
    // NOTE (2026-12-19): must NOT pass `fresh=true` here. That path uses a
    // `no-store` fetch, and this page is prerendered static with
    // `revalidate = 60` — Next throws "Page changed from static to dynamic at
    // runtime" and the worker serves its emergency fallback instead of the
    // page. The default path uses the tagged 1-hour cache, like the city pages.
    profiles = await fetchAllProfiles(seed);
  } catch {
    profiles = [];
  }

  const countIn = (target: string) =>
    profiles.filter((p) => locationMatches(p.location, target)).length;

  const suburbLinks = KAMPALA_NEIGHBOURHOODS.filter(
    (sub) => KAMPALA_AREAS.some((area) => locationMatches(sub, area))
  ).map((sub) => ({
    slug: sub.replace(/\s+/g, "-"),
    name: titleCase(sub),
    count: countIn(sub),
  }));

  const cityLinks = CITY_ORDER.map((city) => ({
    ...city,
    count: countIn(city.slug === "fort-portal" ? "fort portal" : city.slug),
    blurb: CITY_SEO[city.slug]?.intro ?? null,
  }));

  // Spa cards sit above the search box on the hub, mirroring the homepage strip.
  const spaProfiles = profiles.filter((p) => getProfileType(p) === "spa").slice(0, 6);

  const breadcrumbItems = [
    { label: "Escorts in Uganda", href: "/escorts-in", current: true },
  ];

  return (
    <main className="min-h-screen bg-black pt-[88px] sm:pt-[98px] lg:pt-6 pb-8">
      <div className="container mx-auto px-4">
        <Breadcrumbs items={breadcrumbItems} />

        <header className="mb-10 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black mb-3 text-white tracking-tight">
            Escorts in Uganda — Browse by Location
          </h1>
          <p className="text-sm sm:text-base text-gray-300 leading-relaxed">
            This is the location index for Hex Escorts UG. Every city and Kampala
            neighbourhood we cover is listed below with the number of verified
            companions currently based there. Choose a location to see the full
            list of profiles for that area — prices, photos and direct WhatsApp
            contacts are on each profile.
          </p>
        </header>

        {spaProfiles.length > 0 && (
          <section aria-labelledby="hub-spas" className="mb-10">
            <div className="mb-4 flex items-end justify-between gap-2">
              <div>
                <h2 id="hub-spas" className="text-lg sm:text-xl font-bold text-white">
                  Spas &amp; massage centres
                </h2>
                <p className="text-xs text-gray-400">
                  Verified parlours and massage spas around the country.
                </p>
              </div>
              <Link
                href="/spas"
                prefetch={false}
                className="shrink-0 text-xs font-semibold text-pink-400 hover:text-pink-300"
              >
                See all spas →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {spaProfiles.map((profile) => (
                <ProfileCard key={`spa-${profile.id}`} profile={profile} />
              ))}
            </div>
          </section>
        )}

        <LocationProfilesHub profiles={profiles} cities={CITY_ORDER} />

        <section aria-labelledby="cities-heading" className="mb-12">
          <h2 id="cities-heading" className="text-lg sm:text-xl font-bold text-white mb-1">
            Cities and towns in Uganda
          </h2>
          <p className="text-xs sm:text-sm text-gray-400 mb-5">
            Regional coverage, from greater Kampala out to the districts.
          </p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cityLinks.map((city) => (
              <li key={city.slug}>
                <Link
                  href={`/escorts-in/${city.slug}`}
                  prefetch={false}
                  className="block h-full rounded-xl border border-gray-800 bg-gray-950/60 p-4 transition-colors hover:border-pink-500/40 hover:bg-pink-950/20"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white">
                      Escorts in {city.name}
                    </span>
                    {city.count > 0 && (
                      <span className="text-[11px] font-bold text-pink-400">
                        {city.count}
                      </span>
                    )}
                  </span>
                  {city.blurb && (
                    <span className="mt-1.5 block text-xs text-gray-400 leading-relaxed">
                      {city.blurb}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="kampala-heading" className="mb-12">
          <h2 id="kampala-heading" className="text-lg sm:text-xl font-bold text-white mb-1">
            Kampala neighbourhoods
          </h2>
          <p className="text-xs sm:text-sm text-gray-400 mb-5">
            The capital holds most of our companions. These are the areas with
            resident profiles.
          </p>
          <div className="flex flex-wrap gap-2">
            {suburbLinks.map((suburb) => (
              <Link
                key={suburb.slug}
                href={`/escorts-in/kampala/${suburb.slug}`}
                prefetch={false}
                className="rounded-full border border-gray-800 bg-gray-900 px-3 py-1.5 text-xs text-gray-300 transition-colors hover:border-pink-500/40 hover:text-pink-300"
              >
                {suburb.name}
                {suburb.count > 0 && (
                  <span className="ml-1.5 text-[10px] font-bold text-pink-400">
                    {suburb.count}
                  </span>
                )}
              </Link>
            ))}
          </div>
          <p className="mt-5 text-xs text-gray-400">
            <Link href="/escorts-in/kampala" className="text-pink-400 hover:text-pink-300 font-semibold">
              See all Kampala escorts →
            </Link>
          </p>
        </section>

        <section aria-labelledby="categories-heading" className="mb-4">
          <h2 id="categories-heading" className="text-lg sm:text-xl font-bold text-white mb-4">
            Browse by companion type
          </h2>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_SLUGS.map((slug) => (
              <Link
                key={slug}
                href={slug === "vip" ? "/vip" : categoryPath(slug)}
                prefetch={false}
                className="rounded-full border border-gray-800 bg-gray-900 px-3 py-1.5 text-xs text-gray-300 transition-colors hover:border-pink-500/40 hover:text-pink-300"
              >
                {titleCase(slug)} escorts
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

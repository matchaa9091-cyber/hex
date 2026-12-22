import ProfileDetailPageClient from "@/screens/ProfileDetailPage";
import { fetchAllProfiles, fetchProfileById } from "@/data/allProfiles";
import { locationMatches } from "@/lib/locationMatcher";
import Link from "next/link";
import type { Metadata, ResolvingMetadata } from 'next';
import { slugify } from "@/lib/utils";
import { notFound, permanentRedirect } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { getProfileType, PROFILE_TYPE_PAGES } from "@/lib/profile-type";
import type { ProfileType } from "@/types/profile";

export const revalidate = 60; // Cache profile page for 60 seconds
export const dynamicParams = true;

type Props = {
  params: { id: string }
}

function getProfileSeo(profile: ProfileType) {
  const profileType = getProfileType(profile);
  const page = PROFILE_TYPE_PAGES[profileType];
  const entity =
    profileType === "spa" ? "Spa" : profileType === "agency" ? "Escort Agency" : "Escort";
  const title = `${profile.name} | Verified ${entity} in ${profile.location}`;
  const description =
    profileType === "spa"
      ? `Visit ${profile.name}, a verified spa in ${profile.location}, Uganda. View pictures, services and contact details on Hex Escorts UG.`
      : profileType === "agency"
        ? `Browse ${profile.name}, a verified escort agency in ${profile.location}, Uganda. View profiles and direct contact details on Hex Escorts UG.`
        : `Book ${profile.name}, a verified companion in ${profile.location}, Uganda. View pictures and services on Hex Escorts UG.`;
  const ogDescription =
    profileType === "spa"
      ? `Visit ${profile.name}, a verified spa in ${profile.location}. Contact on Hex Escorts UG.`
      : profileType === "agency"
        ? `Browse ${profile.name}, a verified escort agency in ${profile.location}. Contact on Hex Escorts UG.`
        : `Book ${profile.name}, a verified sexy companion located in ${profile.location}. Contact on Hex Escorts UG.`;
  const keywords =
    profileType === "spa"
      ? `${profile.name}, spas ${profile.location}, massage ${profile.location}, spa Uganda, hex escorts, wellness Kampala`
      : profileType === "agency"
        ? `${profile.name}, escort agency ${profile.location}, agencies Uganda, companions Kampala, hex escorts`
        : `${profile.name}, escorts ${profile.location}, sexy girls ${profile.location}, hot girls Uganda, hex escorts, companions Uganda`;

  return { profileType, page, entity, title, description, ogDescription, keywords };
}

export async function generateMetadata(
  { params }: Props,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const id = params.id;
  
  const profile = await fetchProfileById(id);

  if (!profile) {
    return {
      title: "Hex Escorts UG | Verified Escorts Directory",
      robots: { index: false, follow: false },
    };
  }

  const seo = getProfileSeo(profile);

  return {
    title: seo.title,
    description: seo.description,
    openGraph: {
      title: `${profile.name} - Verified ${seo.entity} in ${profile.location}`,
      description: seo.ogDescription,
      images: [profile.profileImage],
    },
    alternates: {
      canonical: `https://www.hexescortsug.com/profile/${slugify(profile.name)}`,
    },
  };
}

export default async function Page({ params }: Props) {
  const { id } = params;
  
  const profile = await fetchProfileById(id);

  // SEO (2026-12-19): a deleted/unknown profile must return a real 404.
  // The 2026-12-15 change redirected these to /directory instead, which
  // produced hundreds of "Soft 404" reports in GSC (Google rejects a redirect
  // to an unrelated page as a valid replacement for missing content). A clean
  // 404 is the honest signal and is removed from the index correctly.
  if (!profile) {
    notFound();
  }

  // SEO Optimization: If accessed via ID instead of Slug, redirect to Slug
  const profileSlug = slugify(profile.name);
  if (id !== profileSlug && id !== profile.id) {
     permanentRedirect(`/profile/${profileSlug}`);
  } else if (id === profile.id && id !== profileSlug) {
     permanentRedirect(`/profile/${profileSlug}`);
  }

  // Internal linking (#7): related companions in the same area plus a link to
  // the location page. Rendered server-side so crawlers see ordinary <a> tags.
  let relatedProfiles: ProfileType[] = [];
  try {
    const allProfiles = await fetchAllProfiles();
    relatedProfiles = allProfiles
      .filter((candidate) => String(candidate.id) !== String(profile.id))
      .filter((candidate) => locationMatches(candidate.location, profile.location))
      .slice(0, 8);
  } catch {
    relatedProfiles = [];
  }
  const locationSlug = (profile.location || "kampala").trim().toLowerCase().replace(/\s+/g, "-");
  const locationHref = `/escorts-in/${locationSlug}`;

  const seo = getProfileSeo(profile);

  // Profile depth (#3): unique, deterministic context per profile instead of a
  // 170-word template. Fields the owner filled in are used first; the fallback
  // sentences are derived from the profile's own data.
  const displayLocation = profile.location || "Kampala";
  const profileTypeLabel =
    seo.profileType === "spa" ? "spa" : seo.profileType === "agency" ? "escort agency" : "companion";
  const servicesList = (profile.services || []).filter(Boolean);
  const profileIntro = profile.description || profile.shortBio || "";
  const facts: { label: string; value: string }[] = [];
  if (profile.age) facts.push({ label: "Age", value: String(profile.age) });
  if (profile.height) facts.push({ label: "Height", value: profile.height });
  if (profile.bodyType) facts.push({ label: "Body type", value: profile.bodyType });
  if (profile.complexion) facts.push({ label: "Complexion", value: profile.complexion });
  facts.push({ label: "Based in", value: displayLocation });

  const canonicalUrl = `https://www.hexescortsug.com/profile/${profileSlug}`;
  const jsonLd = profile && seo ? {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "url": canonicalUrl,
    "dateModified": profile.updatedAt || profile.createdAt || undefined,
    "mainEntity": {
      "@type": seo.page.schemaType,
      "name": profile.name,
      "url": canonicalUrl,
      "image": profile.profileImage,
      "description": profile.description || profile.shortBio || `${profile.name} - verified ${seo.entity.toLowerCase()} in ${profile.location}, Uganda.`,
      "address": {
        "@type": "PostalAddress",
        "addressLocality": profile.location,
        "addressCountry": "UG"
      }
    },
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": canonicalUrl
    }
  } : null;

  const breadcrumbItems =
    seo && seo.page.path !== "/"
      ? [
          { label: seo.page.breadcrumb, href: seo.page.path },
          { label: profile ? profile.name : id, href: `/profile/${profileSlug}`, current: true },
        ]
      : [
          { label: profile ? profile.name : id, href: `/profile/${profileSlug}`, current: true },
        ];

  return (
    <main
      className={`${
        seo?.profileType === "spa"
          ? "spa-executive-page"
          : seo?.profileType === "agency"
            ? "agency-executive-page"
            : "bg-black"
      } min-h-screen pt-[88px] sm:pt-[98px] lg:pt-6 pb-8`}
    >
      <div className="container mx-auto px-4">
        <Breadcrumbs items={breadcrumbItems} />
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
        )}
        <ProfileDetailPageClient profileId={id} initialProfile={profile || undefined} />

        <section aria-labelledby="profile-about-heading" className="mt-10 max-w-3xl">
          <h2 id="profile-about-heading" className="text-base font-bold text-white mb-3">
            About {profile.name} — {profileTypeLabel} in {displayLocation}
          </h2>
          {profileIntro && (
            <p className="text-sm leading-relaxed text-gray-300 mb-4">{profileIntro}</p>
          )}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 mb-4">
            {facts.map((fact) => (
              <div key={fact.label} className="rounded-lg border border-gray-800 bg-gray-950/60 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wide text-gray-500">{fact.label}</dt>
                <dd className="text-sm font-semibold text-gray-100">{fact.value}</dd>
              </div>
            ))}
          </dl>
          {servicesList.length > 0 && (
            <p className="text-sm text-gray-300">
              <span className="font-semibold text-gray-100">Services offered:</span>{" "}
              {servicesList.join(", ")}.
            </p>
          )}
          <p className="mt-4 text-sm leading-relaxed text-gray-400">
            {profile.name} is listed as a {profileTypeLabel} in {displayLocation}, Uganda. Use the
            contact buttons on this page to message directly — rates and availability are confirmed
            with {profile.name} before you meet. Browse the{" "}
            <Link href={locationHref} className="font-semibold text-pink-400 hover:text-pink-300">
              {displayLocation} escorts page
            </Link>{" "}
            for more companions in the same area.
          </p>
        </section>

        <nav aria-label="Related links" className="mt-10 border-t border-gray-900/60 pt-6">
          <h2 className="text-sm font-bold text-white mb-3">
            More companions in {profile.location}
          </h2>
          <p className="mb-4 text-xs text-gray-400">
            <Link href={locationHref} className="font-semibold text-pink-400 hover:text-pink-300">
              See all escorts in {profile.location} →
            </Link>
          </p>
          {relatedProfiles.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {relatedProfiles.map((related) => (
                <li key={related.id}>
                  <Link
                    href={`/profile/${slugify(related.name || related.id)}`}
                    prefetch={false}
                    className="inline-block rounded-full border border-gray-800 bg-gray-950/60 px-3 py-1.5 text-xs text-gray-300 transition-colors hover:border-pink-500/40 hover:text-pink-300"
                  >
                    {related.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </div>
    </main>
  );
}

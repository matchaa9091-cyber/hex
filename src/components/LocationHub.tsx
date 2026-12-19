import Link from "next/link";

// Curated footer hub links ONLY. Every entry below points to a page with real
// content: either the country-level hubs or city pages that actually hold
// resident profiles. Do not re-add the empty suburb/city link matrix here — a
// footer with dozens of links to "No escorts listed" doorway pages is a
// keyword-stuffing / scaled-content signal.
const cityHubs = ["kampala", "entebbe", "jinja"];

// The national location index hub. Linked from every page's footer so the
// restored /escorts-in page is crawlable from anywhere on the site.
const locationIndexHub = { href: "/escorts-in", label: "All Locations in Uganda" };

const categoryHubs = [
  { slug: "vip", label: "VIP Escorts" },
  { slug: "massage", label: "Massage Escorts" },
  { slug: "curvy", label: "Curvy Escorts" },
  { slug: "slim", label: "Slim Escorts" },
  { slug: "thick", label: "Thick Escorts" },
];

const pageHubs = [
  { href: "/spas", label: "Spas & Massage Centers" },
  { href: "/escorts-agency", label: "Escort Agencies" },
  { href: "/directory", label: "Complete Directory" },
  { href: "/price-guide", label: "Price Guide" },
  { href: "/guides", label: "Travel & Booking Guides" },
  { href: "/reviews", label: "Reviews & Trust" },
  { href: "/faq", label: "FAQ" },
];

const LocationHub = () => {
  return (
    <nav
      aria-label="Popular locations and categories"
      className="mt-12 pt-8 border-t border-gray-900/50"
    >
      <div className="flex flex-wrap justify-center md:justify-start gap-x-5 gap-y-2">
        <Link
          href={locationIndexHub.href}
          prefetch={false}
          className="text-pink-400 hover:text-pink-300 transition-colors text-[11px] font-semibold"
        >
          {locationIndexHub.label}
        </Link>
        {cityHubs.map((city) => (
          <Link
            key={city}
            href={`/escorts-in/${city}`}
            prefetch={false}
            className="text-gray-500 hover:text-pink-400 transition-colors text-[11px] capitalize"
          >
            {city.replace(/-/g, " ")} Escorts
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap justify-center md:justify-start gap-x-5 gap-y-2 border-t border-gray-900/30 pt-4">
        {categoryHubs.map((cat) => (
          <Link
            key={cat.slug}
            href={cat.slug === "vip" ? "/vip" : `/category/${cat.slug}`}
            prefetch={false}
            className="text-gray-500 hover:text-pink-400 transition-colors text-[11px] font-medium"
          >
            {cat.label} Uganda
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap justify-center md:justify-start gap-x-5 gap-y-2 border-t border-gray-900/30 pt-4">
        {pageHubs.map((hub) => (
          <Link
            key={hub.href}
            href={hub.href}
            prefetch={false}
            className="text-gray-500 hover:text-pink-400 transition-colors text-[11px] font-medium"
          >
            {hub.label}
          </Link>
        ))}
      </div>
    </nav>
  );
};

export default LocationHub;

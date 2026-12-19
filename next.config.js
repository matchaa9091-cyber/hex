/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
    domains: [
      'dkyikirsvpauhbexbhvu.supabase.co',
      'zdiosdkoxcimlovewroz.supabase.co',
      'wsrv.nl',
      'images.unsplash.com',
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'wsrv.nl',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  async redirects() {
    return [
      // (2026-12-19) /location/* is handled in middleware so each legacy city
      // URL lands on its live /escorts-in/<city> page. It is NOT blanket-sent
      // to the homepage any more — that path only existed to feed the demoted
      // homepage and threw away pages that were still earning clicks.
      {
        source: '/sitemap.txt',
        destination: '/sitemap.xml',
        permanent: true,
      },
    ]
  },
  async rewrites() {
    return [
      {
        source: '/:category(thick|slim|curvy|vip|massage)-escorts-in/:location*',
        destination: '/category/:category/:location*',
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/((?!api/|hx-ctrl|admin).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400',
          },
          {
            key: 'CDN-Cache-Control',
            value: 'public, max-age=300, stale-while-revalidate=86400',
          },
          {
            key: 'Cloudflare-CDN-Cache-Control',
            value: 'public, max-age=300, stale-while-revalidate=86400',
          },
        ],
      },
    ]
  },
  // Force trailing slash for consistency (better for SEO consolidation)
  trailingSlash: false,
}

export default nextConfig;
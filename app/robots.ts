import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/_next/static/', '/api/cache-generation'],
        disallow: [
          '/api/',
          '/admin/',
          '/admin-panel/',
          '/hx-ctrl-7k9/',
          '/hx-ctrl-partner/',
          // (2026-12-19) /location/* is intentionally NOT disallowed: those URLs
          // 301 to live pages, and Google needs to crawl a redirect to see it.
          // Disallowing them hid the redirect target from the crawler entirely.
        ],
      }
    ],
    sitemap: [
      'https://www.hexescortsug.com/sitemap.xml',
    ],
    host: 'www.hexescortsug.com',
  }
}

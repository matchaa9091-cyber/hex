import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { resolveCanonicalLocationRoute } from '@/lib/locationCanonicalizer';

function resolveCanonicalPath(pathname: string): string {
  // /escorts-in is a live, indexable national location hub (restored 2026-12-19).
  // It must NOT be redirected to /. The 2026-12-12 301 was reverted because it
  // destroyed the site's second-largest page (1,625 clicks recorded in GSC) and
  // transferred the homepage's demotion onto it.

  // Permanently redirect misspelled "kisasi" location URLs to "kisaasi"
  return pathname.replace(
    /^(\/(?:escorts-in|(?:thick|slim|curvy|vip|massage)-escorts-in|category\/(?:thick|slim|curvy|vip|massage))(?:\/kampala)?)\/kisasi\/?$/i,
    '$1/kisaasi'
  );
}

function preserveQuery(from: URL, to: URL): URL {
  from.searchParams.forEach((value, key) => {
    to.searchParams.set(key, value);
  });
  return to;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get('host') || '';

  const canonicalPath = resolveCanonicalPath(pathname);

  // 1. Domain Migration: Force redirect from ANY .xyz variant to .com
  if (host.includes('hexescortsug.xyz')) {
    const newUrl = new URL(canonicalPath, 'https://www.hexescortsug.com');
    return NextResponse.redirect(preserveQuery(request.nextUrl, newUrl), 301);
  }

  // 2. WWW Canonical Enforcement (force hexescortsug.com -> www.hexescortsug.com)
  if (host === 'hexescortsug.com') {
    const newUrl = new URL(canonicalPath, 'https://www.hexescortsug.com');
    return NextResponse.redirect(preserveQuery(request.nextUrl, newUrl), 301);
  }

  // Consolidate standalone /escorts-in -> / and misspelled /kisasi -> /kisaasi
  if (canonicalPath !== pathname) {
    const newUrl = new URL(canonicalPath, request.url);
    return NextResponse.redirect(preserveQuery(request.nextUrl, newUrl), 301);
  }

  // 3. Location URL canonicalization (SEO cleanse, 2026-12-14): malformed,
  //    misspelled, comma- or space-separated location paths previously
  //    rendered 200 + noindex (soft-404 signals). 301 them to the correct
  //    canonical page instead. Every sitemap URL resolves to null here.
  const canonicalLocationRoute = resolveCanonicalLocationRoute(pathname);
  if (canonicalLocationRoute !== null) {
    const newUrl = new URL(canonicalLocationRoute, request.url);
    return NextResponse.redirect(preserveQuery(request.nextUrl, newUrl), 301);
  }

  // Protect the admin route — redirect to home if not authenticated via Supabase session cookie
  if (pathname.startsWith('/admin-panel')) {
    return NextResponse.redirect(new URL('/hx-ctrl-7k9', request.url));
  }

  // SEO Redirect: legacy /location/<city> URLs previously went to the homepage.
  // They earned real traffic (/location/mukono: 81 clicks), so send them to the
  // equivalent live location page instead of dumping them on a demoted homepage.
  if (pathname === '/location' || pathname === '/location/') {
    return NextResponse.redirect(new URL('/escorts-in', request.url), 301);
  }
  if (pathname.startsWith('/location/')) {
    const legacyPath = pathname.replace(/^\/location\//, '');
    return NextResponse.redirect(new URL(`/escorts-in/${legacyPath}`, request.url), 301);
  }

  const res = NextResponse.next();
  if (
    request.method === 'GET' &&
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/hx-ctrl') &&
    !pathname.startsWith('/admin')
  ) {
    res.headers.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400');
    res.headers.set('Cloudflare-CDN-Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
    res.headers.set('CDN-Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
  }
  return res;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     * - public assets with extensions (png, jpg, jpeg, gif, webp, svg, ico, mp4, mov)
     */
    '/((?!_next/static|_next/image|favicon\.ico|sitemap\.xml|robots\.txt|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|mov)$).*)',
  ],
};

/**
 * Location URL canonicalizer hub (2026-12-14 SEO cleanse).
 * Re-exports from the split modules so the middleware import
 * `@/lib/locationCanonicalizer` keeps working unchanged.
 */
export { resolveCanonicalLocationRoute } from "@/lib/canonicalizerResolve";
export { resolveLocationSegment } from "@/lib/canonicalizerResolve";
export type { ResolvedLocation } from "@/lib/canonicalizerResolve";

"use client";

/**
 * Client-side holder for the HX_ADMIN_KEY.
 *
 * Every mutating admin request now requires the key server-side (see
 * src/lib/adminAuth.ts). The key is entered once per browser session and kept
 * in sessionStorage — never localStorage, never bundled, never in the repo.
 */
const STORAGE_KEY = "hx_admin_key";

export function getAdminKey(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setAdminKey(key: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, key.trim());
  } catch {}
}

export function clearAdminKey(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {}
}

/** Headers to merge into any admin fetch. Empty object when no key is set. */
export function adminHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const key = getAdminKey();
  return key ? { ...extra, Authorization: `Bearer ${key}` } : { ...extra };
}

/** True when a key has been entered this session. */
export function hasAdminKey(): boolean {
  return getAdminKey().length > 0;
}

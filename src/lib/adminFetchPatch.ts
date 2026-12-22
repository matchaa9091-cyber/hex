"use client";

/**
 * Attaches the HX_ADMIN_KEY to admin API calls made from the dashboard.
 *
 * The 2026-12-19 security pass gated every mutating admin route behind
 * isAdminAuthorized() (app/api/profiles, app/api/upload, app/api/applications,
 * app/api/payments, app/api/admin/clicks). AdminPage.tsx predates that gate and
 * sends no Authorization header, so its list fetch, saves, toggles and deletes
 * all return 401 — and because the UI ignores non-OK responses, edits silently
 * fail to save.
 *
 * Patching window.fetch once on the admin route fixes every call site without
 * rewriting the large admin screen. The key lives in sessionStorage only (same
 * convention as src/lib/adminClient.ts) and is never bundled or persisted.
 */

const STORAGE_KEY = "hx_admin_key";

// Every path whose handler calls isAdminAuthorized().
const ADMIN_API_PREFIXES = [
  "/api/profiles",
  "/api/applications",
  "/api/payments",
  "/api/upload",
  "/api/admin/",
  "/api/hx-partner-data",
];

let installed = false;

export function getStoredAdminKey(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredAdminKey(key: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, key.trim());
  } catch {}
}

export function clearStoredAdminKey(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {}
}

function resolvePath(input: RequestInfo | URL): string | null {
  try {
    const raw =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    return new URL(raw, window.location.origin).pathname;
  } catch {
    return null;
  }
}

/** Idempotently wrap window.fetch so admin API calls carry the admin key. */
export function installAdminFetchPatch(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const path = resolvePath(input);

    if (path && ADMIN_API_PREFIXES.some((prefix) => path.startsWith(prefix))) {
      const key = getStoredAdminKey();
      if (key) {
        const sourceHeaders =
          init?.headers ?? (input instanceof Request ? input.headers : undefined);
        const headers = new Headers(sourceHeaders);
        if (!headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${key}`);
        }
        return originalFetch(input, { ...(init || {}), headers });
      }
    }

    return originalFetch(input, init);
  }) as typeof window.fetch;
}

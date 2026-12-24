"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import AdminPage from "@/screens/AdminPage";
import {
  clearStoredAdminKey,
  getStoredAdminKey,
  installAdminFetchPatch,
  setStoredAdminKey,
} from "@/lib/adminFetchPatch";

/**
 * Admin dashboard entry.
 *
 * AdminPage writes to /api/profiles and /api/upload, both of which now require
 * the HX_ADMIN_KEY secret (see src/lib/adminAuth.ts). This wrapper installs the
 * fetch patch that attaches the key and provides the field to enter it once per
 * session — without it every save returns 401 and silently does nothing.
 *
 * The key is VERIFIED against the server before the dashboard opens. Without
 * this check the screen accepted any text, opened the panel, and every save
 * then failed with a 401 that the UI never surfaced — which looks exactly like
 * "the save button is broken".
 */
const VERIFY_URL = "/api/profiles?admin=true&verify=1";

async function verifyAdminKey(key: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    const res = await fetch(VERIFY_URL, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (res.ok) return { ok: true };
    if (res.status === 401) return { ok: false, reason: "That admin key is not correct." };
    return { ok: false, reason: `Server returned ${res.status}. Try again.` };
  } catch {
    return { ok: false, reason: "Could not reach the server. Check your connection." };
  }
}

export default function Page() {
  const [key, setKey] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    installAdminFetchPatch();
    const stored = getStoredAdminKey();
    if (!stored) {
      setReady(true);
      return;
    }
    // Re-validate a stored key: the secret may have been rotated since it was
    // saved, in which case the dashboard must fall back to the unlock screen
    // instead of opening with a dead key and failing every save.
    let cancelled = false;
    setChecking(true);
    verifyAdminKey(stored).then(({ ok }) => {
      if (cancelled) return;
      if (ok) {
        setKey(stored);
        setUnlocked(true);
      } else {
        clearStoredAdminKey();
      }
      setChecking(false);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleUnlock = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      const trimmed = key.trim();
      if (!trimmed || checking) return;
      setChecking(true);
      setError(null);

      const { ok, reason } = await verifyAdminKey(trimmed);
      if (!ok) {
        clearStoredAdminKey();
        setError(reason || "That admin key is not correct.");
        setChecking(false);
        return;
      }

      setStoredAdminKey(trimmed);
      setUnlocked(true);
      setChecking(false);
    },
    [key, checking]
  );

  const handleLock = useCallback(() => {
    clearStoredAdminKey();
    setKey("");
    setUnlocked(false);
    setError(null);
  }, []);

  if (!ready) return null;

  if (!unlocked) {
    return (
      <main className="min-h-screen bg-black pt-[88px] sm:pt-[98px] lg:pt-6 pb-8 flex items-center justify-center px-4">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm rounded-2xl border border-gray-800 bg-gray-950/70 p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-white">
            <KeyRound className="h-5 w-5 text-pink-400" />
            <h1 className="text-lg font-bold">Admin dashboard</h1>
          </div>
          <p className="text-xs text-gray-400 leading-relaxed">
            Enter the admin key to unlock saving. It is kept for this browser
            session only and is never stored on the server.
          </p>
          <input
            type="password"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Admin key"
            autoComplete="off"
            aria-label="Admin key"
            aria-invalid={Boolean(error)}
            className={`w-full rounded-xl border bg-black px-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:outline-none ${
              error
                ? "border-red-500/70 focus:border-red-500"
                : "border-gray-800 focus:border-pink-500/50"
            }`}
          />
          {error ? (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={!key.trim() || checking}
            className="w-full rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 py-2.5 text-sm font-bold text-white transition-opacity disabled:opacity-40"
          >
            {checking ? "Checking key…" : "Unlock dashboard"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <>
      <AdminPage />
      <button
        type="button"
        onClick={handleLock}
        className="fixed bottom-4 right-4 z-[60] hidden rounded-full border border-gray-700 bg-black/80 px-3 py-1.5 text-xs font-medium text-gray-400 backdrop-blur transition-colors hover:text-white lg:block"
      >
        Lock dashboard
      </button>
    </>
  );
}

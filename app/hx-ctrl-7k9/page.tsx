"use client";

import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import AdminPage from "@/screens/AdminPage";
import {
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
 */
export default function Page() {
  const [key, setKey] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    installAdminFetchPatch();
    const stored = getStoredAdminKey();
    if (stored) {
      setKey(stored);
      setUnlocked(true);
    }
    setReady(true);
  }, []);

  const handleUnlock = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = key.trim();
    if (!trimmed) return;
    setStoredAdminKey(trimmed);
    setUnlocked(true);
  };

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
            onChange={(e) => setKey(e.target.value)}
            placeholder="Admin key"
            autoComplete="off"
            aria-label="Admin key"
            className="w-full rounded-xl border border-gray-800 bg-black px-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-pink-500/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!key.trim()}
            className="w-full rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 py-2.5 text-sm font-bold text-white transition-opacity disabled:opacity-40"
          >
            Unlock dashboard
          </button>
        </form>
      </main>
    );
  }

  return <AdminPage />;
}

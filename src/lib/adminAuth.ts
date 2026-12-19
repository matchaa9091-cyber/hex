/**
 * Server-side admin gate shared by every mutating admin API route.
 *
 * The admin key is the HX_ADMIN_KEY Worker secret (never committed). Clients
 * send it either as `Authorization: Bearer <key>` or `x-hx-admin-key: <key>`.
 *
 * Comparison is constant-time so a wrong key cannot be discovered byte by byte,
 * and it avoids Node-only crypto imports so it runs identically on the Worker
 * edge runtime. When HX_ADMIN_KEY is unset the gate fails CLOSED (deny all) —
 * a missing env var must never silently turn an admin route into a public one.
 */
function constantTimeEqual(a: string, b: string): boolean {
  // Unequal lengths leak length, which is fine for a long random key; we still
  // run the loop over the longer string so the compare time stays uniform.
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i += 1) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function isAdminAuthorized(req: Request): boolean {
  const expected = (process.env.HX_ADMIN_KEY || "").trim();
  if (!expected) return false;

  const auth = req.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const headerKey = (req.headers.get("x-hx-admin-key") || "").trim();
  const provided = bearer || headerKey;
  if (!provided) return false;

  return constantTimeEqual(provided, expected);
}

/** Standard 401 body so every caller returns one consistent shape. */
export function unauthorized(): Response {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

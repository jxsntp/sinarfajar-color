/**
 * Staff session cookies. Supabase access tokens live about an hour, so the sign-in also keeps the
 * refresh token (httpOnly) and the proxy swaps it for a new access token shortly before expiry.
 * This module has no database imports so the proxy can use it.
 */
export const staffCookie = "inaura_staff";
export const staffRefreshCookie = "inaura_staff_refresh";
export const organizationCookie = "inaura_org";
/** How long a staff member stays signed in without signing in again: one long store shift. */
export const staffSessionSeconds = 12 * 60 * 60;
/** Refresh when the access token has less than this left, so a page load never carries an expired token. */
const refreshMarginSeconds = 120;

export function cookieOptions(appEnv: string | undefined) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: appEnv !== "development",
    path: "/",
    maxAge: staffSessionSeconds,
  };
}

/** Reads the token's expiry claim without verifying it; Supabase still verifies the token on every use. */
export function tokenExpiry(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const claims: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const exp = (claims as { exp?: unknown }).exp;
    return typeof exp === "number" ? exp : null;
  } catch {
    return null;
  }
}

export function needsRefresh(token: string | undefined, now = Date.now()) {
  if (!token) return true;
  const exp = tokenExpiry(token);
  return exp === null || exp * 1000 - now < refreshMarginSeconds * 1000;
}

export type RefreshedSession = { accessToken: string; refreshToken: string };

/** Exchanges a refresh token for a new session at Supabase Auth; null when Supabase refuses it. */
export async function refreshStaffSession(
  supabaseUrl: string,
  publishableKey: string,
  refreshToken: string,
): Promise<RefreshedSession | null> {
  const response = await fetch(supabaseUrl + "/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    headers: { apikey: publishableKey, "content-type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
    cache: "no-store",
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { access_token?: unknown; refresh_token?: unknown };
  if (typeof body.access_token !== "string" || typeof body.refresh_token !== "string") return null;
  return { accessToken: body.access_token, refreshToken: body.refresh_token };
}

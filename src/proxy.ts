import { NextResponse, type NextRequest } from "next/server";
import {
  cookieOptions,
  needsRefresh,
  organizationCookie,
  refreshStaffSession,
  staffCookie,
  staffRefreshCookie,
} from "@/domains/authentication/staff-session";

/**
 * Keeps a signed-in staff member signed in: when the Supabase access token is missing or about to
 * expire, swap the refresh token for a new pair before the page or API handler reads the cookie.
 * Requests without a staff refresh cookie (kiosk, mobile report, public pages) pass straight through.
 */
export async function proxy(request: NextRequest) {
  const refreshToken = request.cookies.get(staffRefreshCookie)?.value;
  if (!refreshToken || !needsRefresh(request.cookies.get(staffCookie)?.value)) return NextResponse.next();
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next();

  const session = await refreshStaffSession(url, key, refreshToken).catch(() => null);
  if (!session) {
    // The refresh token was revoked or expired: clear the session so the page sends the user to sign in.
    request.cookies.delete(staffCookie);
    request.cookies.delete(staffRefreshCookie);
    const response = NextResponse.next({ request: { headers: request.headers } });
    response.cookies.delete(staffCookie);
    response.cookies.delete(staffRefreshCookie);
    return response;
  }
  // Update the incoming cookies so this same request already sees the new token.
  request.cookies.set(staffCookie, session.accessToken);
  request.cookies.set(staffRefreshCookie, session.refreshToken);
  const response = NextResponse.next({ request: { headers: request.headers } });
  const options = cookieOptions(process.env.APP_ENV);
  response.cookies.set(staffCookie, session.accessToken, options);
  response.cookies.set(staffRefreshCookie, session.refreshToken, options);
  // Keep the organization cookie alive for as long as the session.
  const organization = request.cookies.get(organizationCookie)?.value;
  if (organization) response.cookies.set(organizationCookie, organization, options);
  return response;
}

export const config = {
  // Pages and APIs only; static assets and images never need a staff session.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml)$).*)"],
};

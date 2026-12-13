import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";
import { allow, type Area, type StaffScope } from "./access";

import { organizationCookie, staffCookie } from "./staff-session";
export { staffCookie } from "./staff-session";
export function authClient() {
  const config = env();
  return createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
// Reads the user id a Supabase access token claims, without trusting it. The id only
// lets the role lookup start alongside the Auth check; the lookup is used only when
// Supabase confirms the same user.
function claimedUser(token: string) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
    return typeof payload.sub === "string" && /^[0-9a-f-]{36}$/i.test(payload.sub) ? payload.sub : undefined;
  } catch {
    return undefined;
  }
}
function access(userId: string, slug: string) {
  return Promise.all([
    db.organization.findUnique({
      where: { slug },
      select: { id: true, membershipRecords: { where: { userId }, select: { role: true, storeId: true } } },
    }),
    db.userProfile.findUnique({ where: { id: userId }, select: { platformAdmin: true } }),
  ]);
}
export async function staffScope(
  token: string | undefined,
  slug: string,
): Promise<StaffScope> {
  if (!token) throw new HttpError(401, "sign_in_required");
  const claimed = claimedUser(token);
  // One round trip: the Auth check and the role lookup for the claimed user run together.
  const [{ data, error }, early] = await Promise.all([
    authClient().auth.getUser(token),
    claimed ? access(claimed, slug) : undefined,
  ]);
  if (error || !data.user) throw new HttpError(401, "invalid_staff_session");
  const userId = data.user.id;
  const [organization, profile] = claimed === userId && early ? early : await access(userId, slug);
  if (!organization) throw new HttpError(403, "permission_denied");
  const organizationId = organization.id;
  if (profile?.platformAdmin)
    return { userId, organizationId, role: "PLATFORM_ADMIN", storeId: null };
  const membership = organization.membershipRecords[0];
  if (!membership) throw new HttpError(403, "permission_denied");
  return {
    userId,
    organizationId,
    role: membership.role,
    storeId: membership.storeId,
  };
}
// The layout and the page of one request share a single staff check.
const requestStaff = cache(async () => {
  const jar = await cookies();
  const token = jar.get(staffCookie)?.value;
  if (!token) throw new HttpError(401, "sign_in_required");
  return staffScope(token, jar.get(organizationCookie)?.value ?? env().CLIENT_SLUG);
});
export async function currentStaff(area?: Area) {
  const scope = await requestStaff();
  if (area) allow(scope, area);
  return scope;
}

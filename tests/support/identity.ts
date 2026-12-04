import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "@prisma/client";

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/**
 * Creates a confirmed staff identity through the Auth admin API, because hosted
 * Supabase requires email confirmation for ordinary sign-ups.
 */
export async function identity(db: PrismaClient, organizationId: string) {
  const email = "foundation-" + randomUUID() + "@example.test";
  const password = randomUUID() + "aA1!";
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, options);
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user)
    throw new Error("Auth fixture creation failed: " + (created.error?.code ?? "missing user"));
  const auth = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, options);
  const { data, error } = await auth.auth.signInWithPassword({ email, password });
  if (error || !data.session)
    throw new Error("Auth fixture sign-in failed: " + (error?.code ?? "missing session"));
  const userId = created.data.user.id;
  await db.userProfile.create({
    data: {
      id: userId,
      memberships: { create: { organizationId, role: "ORG_ADMIN" } },
    },
  });
  return { email, password, userId, accessToken: data.session.access_token };
}

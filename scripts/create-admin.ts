/**
 * Creates (or promotes) an Organization Admin for the client organization.
 *
 *   ADMIN_PASSWORD=... npm run admin:create -- someone@example.com
 *
 * The password is read from the environment so it never appears in shell history arguments or in the
 * repository. An existing account keeps its password unless ADMIN_PASSWORD is set, in which case it is reset.
 */
import { PrismaClient } from "@prisma/client";
import { createClient, type User } from "@supabase/supabase-js";

const email = process.argv[2]?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const url = process.env.SUPABASE_URL, secret = process.env.SUPABASE_SECRET_KEY;
const slug = process.env.CLIENT_SLUG ?? "sinar-fajar";
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Usage: npm run admin:create -- <email>");
if (!url || !secret) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env");
if (password !== undefined && password.length < 8) throw new Error("ADMIN_PASSWORD must be at least 8 characters");

const auth = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin;
const db = new PrismaClient();

async function findUser(address: string): Promise<User | undefined> {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await auth.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((user) => user.email?.toLowerCase() === address);
    if (match || data.users.length < 200) return match;
  }
}

async function main() {
  const organization = await db.organization.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (!organization) throw new Error(`Organization "${slug}" not found`);
  let user = await findUser(email!);
  if (!user) {
    if (!password) throw new Error("ADMIN_PASSWORD is required to create a new account");
    const created = await auth.createUser({ email: email!, password, email_confirm: true });
    if (created.error || !created.data.user) throw created.error ?? new Error("Account creation failed");
    user = created.data.user;
    console.log(`Created account ${email}`);
  } else if (password) {
    const updated = await auth.updateUserById(user.id, { password, email_confirm: true });
    if (updated.error) throw updated.error;
    console.log(`Reset the password for ${email}`);
  }
  await db.userProfile.upsert({ where: { id: user.id }, create: { id: user.id }, update: {} });
  await db.membership.upsert({
    where: { userId_organizationId: { userId: user.id, organizationId: organization.id } },
    create: { userId: user.id, organizationId: organization.id, role: "ORG_ADMIN" },
    update: { role: "ORG_ADMIN", storeId: null },
  });
  console.log(`${email} is an Organization Admin of ${organization.name}. Sign in at /login.`);
}

main().finally(() => db.$disconnect());

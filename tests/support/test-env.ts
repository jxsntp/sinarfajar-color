import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
// Tests never spend the real AI key; those that need one stub a fake.
process.env.OPENROUTER_API_KEY = "";
// Tests run against the project's hosted Supabase development database (see docs/DECISIONS.md, 2026-12-04).
// They create uniquely named fixtures and never delete existing data.
const missing = ["DATABASE_URL", "DIRECT_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"]
  .filter((name) => !process.env[name] || process.env[name]!.startsWith("PASTE_"));
const auth = URL.parse(process.env.SUPABASE_URL ?? "");
if (
  process.env.APP_ENV !== "development" ||
  missing.length ||
  auth?.protocol !== "https:" ||
  !auth.hostname.endsWith(".supabase.co")
) {
  throw new Error(
    "Integration and browser tests need APP_ENV=development and the Supabase settings in .env" +
      (missing.length ? " (missing: " + missing.join(", ") + ")." : "."),
  );
}

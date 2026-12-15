import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
// Tests run against a hosted Supabase development project and create uniquely named fixtures.
// The live project serves real customers, so tests refuse it (docs/DECISIONS.md, 2026-12-15) unless
// TESTS_ON_LIVE_DATABASE=allow is set for the transition, until the separate development project exists.
const LIVE_PROJECT_REF = "djokaatxnkrbqonvjpvk";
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

const onLive = [process.env.SUPABASE_URL, process.env.DATABASE_URL, process.env.DIRECT_URL].some((value) => value?.includes(LIVE_PROJECT_REF));
if (onLive && process.env.TESTS_ON_LIVE_DATABASE !== "allow") {
  throw new Error(
    "Tests are pointed at the live Supabase project. Point .env at the development project (docs/DEPLOYMENT.md, " +
      "'Development database'), or set TESTS_ON_LIVE_DATABASE=allow while it does not exist yet.",
  );
}

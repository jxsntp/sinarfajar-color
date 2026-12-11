import { defineConfig } from "@playwright/test";
import "./tests/support/test-env";
import { researchStations } from "./tests/support/color-station";
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  // The hosted Supabase database is a network round trip away (docs/DECISIONS.md, 2026-12-04).
  timeout: 240000,
  expect: { timeout: 30000 },
  use: {
    baseURL: "http://127.0.0.1:3308",
    browserName: "chromium",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: "off",
    screenshot: "off",
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3308",
    // Browser tests enroll kiosks with real device keys, so the local auto-connect is off.
    env: { OPENROUTER_API_KEY: "", REPORT_ORIGIN: "http://127.0.0.1:3308", COLOR_STATIONS: researchStations,
      LOCAL_KIOSK_AUTOCONNECT: "false" },
    url: "http://127.0.0.1:3308/login",
    timeout: 90000,
    reuseExistingServer: false,
  },
});

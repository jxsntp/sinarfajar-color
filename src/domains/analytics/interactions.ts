import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { allow, type StaffScope } from "../authentication/access";
import { dayStart } from "./report";

/** Human names for the tracked controls; an unknown slug is shown as recorded. */
export const controlNames: Record<string, string> = {
  "camera-start": "Kiosk · Turn on camera",
  "camera-analyze": "Kiosk · Analyze my colors",
  "camera-retry": "Kiosk · Retry camera",
  "drape-option-a": "Kiosk · Drape option A",
  "drape-option-b": "Kiosk · Drape option B",
  "drape-same": "Kiosk · Drapes look the same",
  "fit-yes": "Colors suit me",
  "fit-no": "Colors don't suit me",
  "fit-recheck": "Kiosk · Compare again",
  "fit-keep": "Kiosk · Keep this result",
  "qr-recover": "Kiosk · Recover QR",
  "qr-retry": "Kiosk · Retry QR",
  "session-end": "Kiosk · End session",
  "staff-readout": "Kiosk · Staff measurement details",
  "report-discover": "Phone · Discover jewelry (before 2026-12-16)",
  "report-section-jewelry": "Phone · Open jewelry section (before 2026-12-18)",
  "report-section-colors": "Phone · Open full palette",
  "report-section-face": "Phone · Open face details",
  "jewelry-piece-open": "Phone · Open a jewelry piece",
  "jewelry-show": "Phone · See my jewelry",
  "jewelry-tab-necklace": "Phone · Jewelry tab: necklaces (before 2026-12-18)",
  "jewelry-tab-bracelet": "Phone · Jewelry tab: bracelets (before 2026-12-18)",
  "jewelry-tab-earring": "Phone · Jewelry tab: earrings (before 2026-12-18)",
  "jewelry-tab-ring": "Phone · Jewelry tab: rings (before 2026-12-18)",
  "report-save": "Phone · Save palette card",
  "report-share": "Phone · Share palette card",
  "report-social": "Phone · Social link",
  "discover-submit": "Phone · Get recommendations",
  "privacy-marketing": "Phone · Withdraw marketing consent",
  "privacy-camera": "Phone · Withdraw camera consent",
  "privacy-delete": "Phone · Delete report",
};

export type ControlUsage = { target: string; name: string; channel: string; presses: number; sessions: number };

/** How often each tracked control was pressed in the date range, and by how many sessions, most used first. */
export async function controlUsage(
  scope: StaffScope,
  filter: { from: string; to: string; store?: string },
): Promise<ControlUsage[]> {
  allow(scope, "dashboard");
  const from = dayStart(filter.from);
  const to = new Date(dayStart(filter.to).getTime() + 86400000);
  const store = scope.storeId ?? filter.store;
  const rows = await db.$queryRaw<{ target: string; channel: string; presses: bigint; sessions: bigint }[]>`
    SELECT e.target, e.channel::text AS channel, count(*) AS presses, count(DISTINCT e."sessionId") AS sessions
    FROM "InteractionEvent" e
    JOIN "CustomerSession" s ON s.id = e."sessionId" AND s."organizationId" = e."organizationId"
    WHERE e."organizationId" = ${scope.organizationId}::uuid AND e.name = 'ui_interaction'
      AND e."occurredAt" >= ${from} AND e."occurredAt" < ${to}
      ${store ? Prisma.sql`AND s."storeId" = ${store}::uuid` : Prisma.empty}
    GROUP BY e.target, e.channel
    ORDER BY presses DESC, e.target
    LIMIT 50`;
  return rows.map((row) => ({
    target: row.target,
    name: controlNames[row.target] ?? row.target,
    channel: row.channel,
    presses: Number(row.presses),
    sessions: Number(row.sessions),
  }));
}

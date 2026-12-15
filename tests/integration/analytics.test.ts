import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { identity } from "../support/identity";
import { registerDevice } from "@/domains/devices/service";
import { startSession } from "@/domains/sessions/service";
import {
  analyticsReport,
  defaultFilters,
  dayStart,
} from "@/domains/analytics/report";
import { saveAnalyticsInput, financeReport } from "@/domains/analytics/inputs";
import type { StaffScope } from "@/domains/authentication/access";

let staff: StaffScope, storeId: string, kiosk: string;
const sku = "REVIEW-01";
beforeAll(async () => {
  const org = await db.organization.create({
    data: { name: "Analytics test", slug: "analytics-" + randomUUID() },
  });
  const user = await identity(db, org.id);
  staff = {
    organizationId: org.id,
    userId: user.userId,
    storeId: null,
    role: "ORG_ADMIN",
  };
  storeId = (
    await db.store.create({
      data: { name: "Analytics fixture", organizationId: org.id, code: "QA" },
    })
  ).id;
  const brand = await db.brand.create({
    data: { organizationId: org.id, name: "Analytics brand" },
  });
  const product = await db.product.create({
    data: {
      organizationId: org.id,
      brandId: brand.id,
      sku,
      name: "Ring",
      category: "ring",
      goldColor: "yellow",
      purity: "18K",
    },
  });
  await db.inventory.create({
    data: {
      organizationId: org.id,
      storeId,
      productId: product.id,
      price: "1000.00",
      onHand: 5,
    },
  });
  kiosk = (await registerDevice(staff, storeId, "Analytics kiosk", "KIOSK"))
    .credential;
});
afterEach(() => vi.unstubAllEnvs());
afterAll(() => db.$disconnect());
it("counts kiosk sessions in the named opening cohort", async () => {
  const date = defaultFilters().to;
  const day = dayStart(date);
  const campaign = await saveAnalyticsInput(staff, {
    action: "campaign",
    storeId,
    label: "Opening verification",
    startsAt: day,
    endsAt: new Date(day.getTime() + 86400000),
  });
  await saveAnalyticsInput(staff, {
    action: "daily",
    storeId,
    day: date,
    campaignId: campaign.id,
    visitors: 10,
    verifiedContent: 2,
    sourceRef: "Approved count",
  });
  const first = await startSession(kiosk);
  await startSession(kiosk);
  // A/B experiments were removed (2026-12-14), so sessions get no assignment.
  expect(await db.experimentAssignment.count({ where: { sessionId: first.sessionId } })).toBe(0);
  await db.interactionEvent.createMany({
    data: [
      "color_analysis_started",
      "color_result_viewed",
      "mobile_report_opened",
      "qr_displayed",
    ].map((name) => ({
      organizationId: staff.organizationId,
      sessionId: first.sessionId,
      name,
      channel: name === "mobile_report_opened" ? "MOBILE" : "KIOSK",
      occurredAt: new Date(),
    })),
  });
  const filter = {
    from: date,
    to: date,
    campaign: campaign.id,
    store: storeId,
  };
  const result = await analyticsReport(
    staff,
    filter,
    new Date(Date.now() + 2 * 86400000),
  );
  expect(result.cohort).toEqual({ opening: 2, ongoing: 0 });
  expect(result.metrics.find((m) => m.label === "Kiosk adoption")?.value).toBe(
    0.2,
  );
  expect(result.metrics.find((m) => m.label === "QR handoff")?.value).toBe(1);
  const marketing = { ...staff, role: "MARKETING_ANALYST" as const };
  expect(
    (await analyticsReport(marketing, filter)).metrics.some(
      (m) => m.unit === "USD" || m.unit === "IDR",
    ),
  ).toBe(false);
  await expect(financeReport(marketing, storeId)).rejects.toMatchObject({
    status: 403,
  });
  await expect(
    analyticsReport(
      { ...staff, storeId, role: "STORE_MANAGER" },
      { ...filter, store: randomUUID() },
    ),
  ).rejects.toMatchObject({ status: 404 });
});

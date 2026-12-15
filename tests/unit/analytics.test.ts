import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import {
  summarize,
  productIntelligence,
  type SessionFact,
  type EventFact,
} from "@/domains/analytics/metrics";
import { csvRow } from "@/domains/analytics/csv";
import { financialResult } from "@/domains/analytics/inputs";

const event = (
  name: string,
  at = 1,
  extra: Partial<EventFact> = {},
): EventFact => ({
  name,
  at,
  channel: "MOBILE",
  productId: null,
  runId: null,
  rank: null,
  ...extra,
});
const session = (id: string, events: EventFact[]): SessionFact => ({
  id,
  events,
  storeId: "store",
  day: "2026-11-01",
  start: 0,
  campaignId: null,
  assisted: false,
  runs: [],
  sales: [],
  feedback: [],
});
const context = { visitors: 10, verifiedContent: null, salesAvailable: false };
describe("known analytics data", () => {
  it("counts unique sessions and uses denominator intersections", () => {
    const rows = [
      session("one", [
        event("color_analysis_started"),
        event("color_result_viewed"),
        event("qr_displayed"),
        event("mobile_report_opened"),
        event("mobile_report_opened"),
        event("recommendation_impression", 2, {
          runId: "run",
          productId: "one",
          rank: 1,
        }),
        event("recommended_product_clicked", 3, {
          runId: "run",
          productId: "one",
          rank: 1,
        }),
        event("recommended_product_clicked", 4, {
          runId: "run",
          productId: "one",
          rank: 1,
        }),
      ]),
      session("two", [
        event("color_analysis_started"),
        event("color_analysis_completed"),
        event("recommended_product_clicked", 3, {
          runId: "other",
          productId: "one",
          rank: 1,
        }),
      ]),
      session("three", []),
    ];
    const result = summarize(rows, context);
    const read = (label: string) =>
      result.metrics.find((m) => m.label === label);
    expect(read("Kiosk adoption")?.value).toBe(0.3);
    expect(read("QR handoff")).toMatchObject({
      value: 0.5,
      numerator: 1,
      denominator: 2,
    });
    expect(read("Unique mobile report opens")?.value).toBe(1);
    expect(read("Mobile product CTR")).toMatchObject({
      value: 1,
      numerator: 1,
      denominator: 1,
    });
    expect(read("Attributed purchase sessions")).toBeUndefined();
    expect(result.diagnostics.clickWithoutImpression).toBe(1);
  });
  it("deduplicates brand activity across SKUs and uses a matching run impression", () => {
    const run = {
      id: "run",
      strategy: "rules",
      assigned: "rules",
      status: "COMPLETE",
      fallback: false,
      latency: 9,
      prompt: null,
      candidates: [],
      attempts: [],
    };
    const row = {
      ...session("s", [
        event("product_detail_viewed", 1, { productId: "p1" }),
        event("product_detail_viewed", 1, { productId: "p2" }),
        event("recommendation_impression", 2, {
          productId: "p1",
          runId: "run",
          rank: 1,
        }),
        event("recommended_product_clicked", 3, {
          productId: "p1",
          runId: "run",
          rank: 1,
        }),
      ]),
      runs: [run],
    };
    const data = productIntelligence(
      [row],
      [
        { id: "p1", sku: "A", name: "A", brand: "Brand", category: "ring" },
        { id: "p2", sku: "B", name: "B", brand: "Brand", category: "ring" },
      ],
    );
    expect(data.brands[0].views).toBe(1);
    expect(data.ranked[0]).toMatchObject({
      rank: 1,
      clicks: 1,
      impressions: 1,
      strategy: "rules",
    });
    expect(data.products.find((p) => p.sku === "A")?.shownToStaff).toBe(0);
  });
  it("measures staff engagement from the customer's Show staff tap, not from staff actions", () => {
    const shown = session("shown", [
      event("color_analysis_completed", 1, { channel: "KIOSK" }),
      event("recommendation_impression", 2, { productId: "one", runId: "run", rank: 1 }),
      event("staff_card_shown", 3, { productId: "one", runId: "run", rank: 1 }),
    ]);
    const quiet = session("quiet", [event("color_analysis_completed", 1, { channel: "KIOSK" })]);
    // A staff-side event with the same name never counts: engagement is the customer's own tap.
    const staffSide = session("staff", [
      event("color_analysis_completed", 1, { channel: "KIOSK" }),
      event("staff_card_shown", 3, { channel: "STAFF", productId: "one" }),
    ]);
    const result = summarize([shown, quiet, staffSide], context);
    const read = (label: string) => result.metrics.find((m) => m.label === label);
    expect(read("Shown-to-staff sessions")?.value).toBe(1);
    expect(read("Staff engagement")).toMatchObject({ value: 1 / 3, numerator: 1, denominator: 3 });
    expect(read("Recommendation-to-staff")).toMatchObject({ numerator: 1, denominator: 1 });
    // Sales are logged by the store's own system; the app reports no purchase or try-on KPIs.
    for (const label of ["Attributed purchase sessions", "Try-on-to-purchase", "Physical try-on sessions"])
      expect(read(label)).toBeUndefined();
  });
  it("requires a comparable control for incremental contribution and quotes CSV formula-like cells", () => {
    const d = (value: number) => new Prisma.Decimal(value);
    const row = {
      initialInvestment: d(1000),
      softwareCost: d(100),
      inferenceCost: d(20),
      operationsCost: d(30),
      grossProfit: d(900),
      controlGrossProfit: d(500),
      controlRef: "Approved",
    };
    expect(financialResult(row)).toMatchObject({
      operatingCost: "150.00",
      contribution: "250.00",
      payback: 4,
      annualizedRoi: 2,
    });
    expect(
      financialResult({ ...row, controlRef: null }).contribution,
    ).toBeNull();
    expect(csvRow(["=WEBSERVICE()", 'two"words', -5])).toBe(
      '"\'=WEBSERVICE()","two""words","-5"',
    );
  });
});

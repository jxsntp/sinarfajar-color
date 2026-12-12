import { describe, expect, it } from "vitest";
import { journey, scorecard } from "@/domains/analytics/scorecard";
import { rate, type Metric } from "@/domains/analytics/metrics";

const metrics: Metric[] = [
  rate("QR handoff", 7, 10),
  rate("Mobile product CTR", 3, 10),
  { label: "Customer satisfaction", value: 4.5, unit: "score" },
  { label: "Kiosk starts", value: 20 },
  { label: "Completed analyses", value: 10 },
  rate("Mobile inquiry rate", 2, 0),
];

describe("pilot KPI scorecard", () => {
  const rows = new Map(scorecard(metrics).map((row) => [row.title, row]));

  it("compares each KPI with its project-context target", () => {
    expect(rows.get("QR handoff")).toMatchObject({ value: 0.7, target: 0.6, status: "met", numerator: 7, denominator: 10, primary: true });
    expect(rows.get("Product CTR")).toMatchObject({ value: 0.3, target: 0.4, status: "below" });
    expect(rows.get("Customer satisfaction")).toMatchObject({ value: 4.5, target: 4.3, status: "met", unit: "score" });
  });

  it("reports missing data as unavailable, never as missed", () => {
    expect(rows.get("Mobile inquiry rate")?.status).toBe("unavailable");
    expect(rows.get("Kiosk adoption")).toMatchObject({ status: "unavailable", note: "Needs store footfall" });
  });

  it("orders the journey from kiosk to store with shares of kiosk starts", () => {
    const steps = journey(metrics);
    expect(steps.map((s) => s.stage)).toEqual(["Kiosk", "Kiosk", "Kiosk", "Phone", "Phone", "Phone", "Phone", "Store", "Store"]);
    expect(steps[0]).toMatchObject({ value: 20, share: 1 });
    expect(steps[1]).toMatchObject({ value: 10, share: 0.5 });
    expect(steps[2].value).toBeNull();
  });
});

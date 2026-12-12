import type { Metric } from "./metrics";

/**
 * The pilot KPI scorecard from docs/PROJECT_CONTEXT.md section 8. Targets are proposed pilot targets,
 * not benchmarks; a metric without data is reported as unavailable, never as missed.
 */
export const scorecardTargets = [
  { metric: "Kiosk adoption", title: "Kiosk adoption", target: 0.25, unit: "rate", note: "Needs store footfall" },
  { metric: "Analysis completion", title: "Analysis completion", target: 0.85, unit: "rate" },
  { metric: "QR handoff", title: "QR handoff", target: 0.6, unit: "rate", primary: true },
  { metric: "Successful mobile activation", title: "Mobile activation", target: 0.8, unit: "rate" },
  { metric: "Mobile product CTR", title: "Product CTR", target: 0.4, unit: "rate", primary: true },
  { metric: "Mobile inquiry rate", title: "Mobile inquiry rate", target: 0.2, unit: "rate" },
  { metric: "Inquiry-to-try-on", title: "Inquiry to try-on", target: 0.6, unit: "rate" },
  { metric: "Try-on-to-purchase", title: "Try-on to purchase", target: 0.25, unit: "rate" },
  { metric: "Mobile return rate", title: "Mobile return rate", target: 0.15, unit: "rate" },
  { metric: "Recommendation relevance", title: "Recommendation relevance", target: 0.85, unit: "rate" },
  { metric: "Customer satisfaction", title: "Customer satisfaction", target: 4.3, unit: "score" },
] as const;

export type ScoreStatus = "met" | "below" | "unavailable";
export type ScoreRow = {
  title: string;
  value: number | null;
  unit: "rate" | "score";
  target: number;
  status: ScoreStatus;
  numerator?: number;
  denominator?: number;
  note?: string;
  primary: boolean;
};

export function scorecard(metrics: Metric[]): ScoreRow[] {
  const byLabel = new Map(metrics.map((m) => [m.label, m]));
  return scorecardTargets.map((t) => {
    const m = byLabel.get(t.metric);
    const value = m?.value ?? null;
    return {
      title: t.title,
      value,
      unit: t.unit,
      target: t.target,
      status: value === null ? "unavailable" : value >= t.target ? "met" : "below",
      numerator: m?.numerator,
      denominator: m?.denominator,
      note: value === null ? ("note" in t ? t.note : m?.missing ?? "No data yet") : undefined,
      primary: "primary" in t && t.primary,
    };
  });
}

/** The customer journey from PROJECT_CONTEXT section 3: kiosk, phone, then store. */
export const journeySteps = [
  { stage: "Kiosk", metric: "Kiosk starts", title: "Started the kiosk" },
  { stage: "Kiosk", metric: "Completed analyses", title: "Got a season" },
  { stage: "Kiosk", metric: "Visible QR displays", title: "Saw the QR code" },
  { stage: "Phone", metric: "Unique mobile report opens", title: "Opened report on phone" },
  { stage: "Phone", metric: "Explicit activation sessions", title: "Asked for jewelry" },
  { stage: "Phone", metric: "Recommendation-clicking sessions", title: "Opened a product" },
  { stage: "Phone", metric: "Product inquiry sessions", title: "Asked about a product" },
  { stage: "Store", metric: "Physical try-on sessions", title: "Tried jewelry on" },
  { stage: "Store", metric: "Attributed purchase sessions", title: "Bought" },
] as const;

export function journey(metrics: Metric[]) {
  const byLabel = new Map(metrics.map((m) => [m.label, m]));
  const counts = journeySteps.map((step) => {
    const m = byLabel.get(step.metric);
    // Rate metrics carry the session count as their numerator.
    const value = m ? (m.unit === "rate" ? m.numerator ?? null : m.value) : null;
    return { ...step, value };
  });
  const top = counts[0].value ?? 0;
  return counts.map((step) => ({ ...step, share: top && step.value !== null ? step.value / top : null }));
}

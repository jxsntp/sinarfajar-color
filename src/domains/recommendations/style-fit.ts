import { prototype, type SeasonId } from "../color-analysis/seasons";
import type { Candidate } from "../catalog/service";

/**
 * How well a product's visible character suits the customer's confirmed color season. Staff never enter
 * compatibility: it is derived here from the product's standard attributes (tampilan, batu, permukaan) and the
 * season's position on the depth and clarity axes.
 *
 * Seasonal color analysis pairs high-contrast, clear coloring (Bright and Deep/Dark seasons) with bolder pieces
 * and sparkle, and light or muted coloring (Light and Soft seasons) with finer pieces and softer finishes. These
 * are styling heuristics to rank a store's stock, not measured outcomes; their weight stays below the customer's
 * explicit choices (see `evidence` in engines.ts).
 */
export type StyleFit = { score: number; reason?: string };

const reasons = {
  bold: "Its bold presence suits the strong contrast of your coloring.",
  thin: "Its delicate scale suits the light, soft contrast of your coloring.",
  medium: "Its balanced scale suits the moderate contrast of your coloring.",
  sparkle: "Its stones add the sparkle that suits your clear coloring.",
  soft: "Its soft finish suits your muted coloring.",
} as const;
export const styleFitReasons = Object.values(reasons);

type Attributes = Pick<Candidate, "profile" | "hasStone" | "finish">;

export function styleFit(product: Attributes, season: SeasonId | undefined): StyleFit {
  if (!season) return { score: 0 };
  const { depth, clarity } = prototype(season);
  // Positive: deep and clear coloring (high contrast). Negative: light and muted coloring.
  const intensity = (clarity - depth) / 2;
  const parts: { score: number; reason: string }[] = [];
  if (product.profile === "bold") parts.push({ score: clamp01(intensity / 0.6), reason: reasons.bold });
  if (product.profile === "thin") parts.push({ score: clamp01(-intensity / 0.6), reason: reasons.thin });
  if (product.profile === "medium") parts.push({ score: clamp01(1 - Math.abs(intensity) / 0.8), reason: reasons.medium });
  if (product.hasStone === true) parts.push({ score: clamp01(clarity / 0.8), reason: reasons.sparkle });
  if (product.finish === "matte" || product.finish === "textured")
    parts.push({ score: clamp01(-clarity / 0.8), reason: reasons.soft });
  if (!parts.length) return { score: 0 };
  const score = parts.reduce((sum, part) => sum + part.score, 0) / parts.length;
  const best = parts.reduce((a, b) => (b.score > a.score ? b : a));
  return { score, reason: best.score >= 0.5 ? best.reason : undefined };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

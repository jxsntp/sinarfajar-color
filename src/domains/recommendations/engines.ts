import { z } from "zod";
import { faceFit } from "./face-fit";
import type { Candidate } from "../catalog/service";
import type { Preferences, Weights } from "../catalog/input";
import { paletteFit, type PaletteContext } from "./palette-evidence";
import { jewelryCategory, type JewelryCategory } from "./jewelry-categories";
import { styleFit } from "./style-fit";
import { metalOrder } from "../color-analysis/seasons";

export type RankingInput = {
  candidates: Candidate[];
  preferences: Preferences;
  color: string | null; // Kept for historical evaluation case compatibility.
  palette?: PaletteContext | null;
  weights: Weights;
};
export type Ranking = { sku: string; rank: number; reason: string }[];
export type Usage = { input: number; output: number; cost: number | null };
export interface RecommendationEngine {
  rank(input: RankingInput): Promise<{ items: Ranking; usage?: Usage }>;
}
/** The season's next-best gold after the preferred one, offered as the alternative in each category. */
const secondGold = (input: Pick<RankingInput, "palette" | "preferences">) =>
  input.palette?.source === "camera_trial" && input.palette.season && input.preferences.preferredGold
    ? metalOrder(input.palette.season).find((metal) => metal !== input.preferences.preferredGold) : undefined;
const neutralReason =
  "An option to explore from this store's eligible selection.";
export function evidence(p: Candidate, input: RankingInput) {
  const { preferences: pref, weights: w } = input;
  let score = 0;
  const reasons: string[] = [];
  if (pref.style && p.styleTags.includes(pref.style)) {
    score += w.style;
    reasons.push("Selected for your " + pref.style + " style preference.");
  }
  if (pref.occasion && p.occasionTags.includes(pref.occasion)) {
    score += w.occasion;
    reasons.push("Selected for your " + pref.occasion + " occasion.");
  }
  if (pref.preferredGold === p.goldColor) {
    score += w.gold;
    reasons.push(input.palette?.source === "camera_trial"
      ? "Matches the metal color suggested in your camera result." : "Reflects your preferred gold color.");
  }
  else if (secondGold(input) === p.goldColor) reasons.push("Its metal color is your second-best match.");
  const match = paletteFit(p.visibleColors, input.palette);
  const activeSoftWeights = [pref.style && w.style, pref.occasion && w.occasion, pref.preferredGold && w.gold]
    .filter((weight): weight is number => typeof weight === "number" && weight > 0);
  const profileCap = Math.min(w.color, 0.95, ...activeSoftWeights.map((weight) => weight * 0.49));
  if (match.reason && profileCap > 0) {
    score += profileCap * match.score;
    reasons.push(match.reason);
  }
  const fit = styleFit(p, input.palette?.season);
  if (fit.score > 0) score += w.season * fit.score;
  if (fit.reason) reasons.push(fit.reason);
  const face = faceFit(p, input.palette?.faceShape);
  if (face.score > 0) score += (w.face ?? 0) * face.score;
  if (face.reason) reasons.push(face.reason);
  // Unpriced pieces are quoted in store at the day's gold rate, so the budget neither helps nor hurts them.
  if (pref.maxBudget && p.price !== null) {
    score += w.budget * Math.max(0, 1 - Number(p.price) / Math.max(1, Number(pref.maxBudget)));
    reasons.push("One of the options within your selected budget.");
  }
  return {
    score, paletteScore: profileCap > 0 ? match.score : 0,
    paletteReason: profileCap > 0 ? match.reason : undefined, paletteKind: profileCap > 0 ? match.kind : undefined,
    styleReason: fit.reason, faceReason: face.reason,
    tier: Number(!!pref.preferredGold && pref.preferredGold === p.goldColor),
    // After the gold, a piece that clearly suits the face comes before one that only scores higher overall, and a
    // piece the styling guide made for this face comes before one judged from its line and shape alone.
    faceTier: face.score >= 0.8 ? (p.faceShapes?.length ? 2 : 1) : 0, reasons: [...reasons, neutralReason],
  };
}

/**
 * A season report gets two pieces of each category: the best match, and the best in the season's next gold
 * (2026-12-18). Other reports get the best of the whole pool.
 */
export async function selectCandidates(
  pages: AsyncIterable<Candidate[]>,
  input: Omit<RankingInput, "candidates">,
  limit: number,
) {
  type Choice = { product: Candidate; tier: number; faceTier: number; score: number };
  const pool: Choice[] = [];
  const byCategory = input.palette?.categoryCoverage ? new Map<JewelryCategory, Choice[]>() : null;
  const compare = (a: Choice, b: Choice) => b.tier - a.tier || b.faceTier - a.faceTier || b.score - a.score ||
    (a.product.sku < b.product.sku ? -1 : a.product.sku > b.product.sku ? 1 : 0);
  for await (const page of pages) {
    for (const product of page) {
      const { tier, faceTier, score } = evidence(product, { ...input, candidates: [] });
      const choice = { product, tier, faceTier, score };
      if (!byCategory) {
        pool.push(choice);
        continue;
      }
      const category = jewelryCategory(product.category);
      if (category) byCategory.set(category, [...(byCategory.get(category) ?? []), choice]);
    }
    if (!byCategory) {
      pool.sort(compare);
      pool.length = Math.min(pool.length, limit, 24);
    }
  }
  // The camera result's gold and the season's next one; a season report shows no other.
  const second = secondGold(input);
  const seasonGolds = second ? [input.preferences.preferredGold, second] : null;
  const choices = byCategory ? [...byCategory.values()].flatMap((group) => {
    // A season report shows only its best and second-best gold; a category short on those shows fewer pieces.
    const [best, ...rest] = group.filter(({ product }) => !seasonGolds || seasonGolds.includes(product.goldColor as never)).sort(compare);
    if (!best) return [];
    const next = rest.find(({ product }) => product.goldColor === secondGold(input)) ?? rest[0];
    return next ? [best, next] : [best];
  }).sort(compare) : pool;
  return choices.map(({ product }) => product);
}
export const rulesEngine: RecommendationEngine = {
  async rank(input) {
    const pool = input.candidates.map((p) => ({ p, ...evidence(p, input) }));
    const items: Ranking = [];
    const brands = new Set<string>(),
      categories = new Set<string>();
    const adjusted = (v: (typeof pool)[number]) =>
      v.score +
      input.weights.diversity *
        (Number(!brands.has(v.p.brand)) +
          Number(!categories.has(v.p.category)));
    // A season report shows all its pieces: two in each of the four categories.
    const limit = input.palette?.categoryCoverage ? 8 : 5;
    while (pool.length && items.length < limit) {
      pool.sort(
        (a, b) => b.tier - a.tier || b.faceTier - a.faceTier || adjusted(b) - adjusted(a) || (a.p.sku < b.p.sku ? -1 : 1),
      );
      const chosen = pool.shift()!;
      const second = [chosen.faceReason, chosen.paletteReason, chosen.styleReason].find((reason) => reason && reason !== chosen.reasons[0]);
      items.push({
        sku: chosen.p.sku,
        rank: items.length + 1,
        reason: second ? chosen.reasons[0] + " " + second : chosen.reasons[0],
      });
      brands.add(chosen.p.brand);
      categories.add(chosen.p.category);
    }
    return { items };
  },
};
export const rankingSchema = z
  .object({
    recommendations: z
      .array(
        z
          .object({
            sku: z.string(),
            rank: z.number().int().positive(),
            reason: z.string().min(1).max(220),
          })
          .strict(),
      )
      .max(5),
  })
  .strict();
export function groundedReason(reason: string, evidence: string[]) {
  return evidence.some(
    (first) =>
      reason === first ||
      evidence.some(
        (second) => second !== first && reason === first + " " + second,
      ),
  );
}
export function validateRanking(raw: unknown, input: RankingInput): Ranking {
  const rows = rankingSchema
    .parse(raw)
    .recommendations.sort((a, b) => a.rank - b.rank);
  const seen = new Set<string>();
  if (rows.length !== Math.min(input.candidates.length, 5))
    throw new Error("incomplete_ranking");
  const preferred = input.preferences.preferredGold;
  const preferredCount = preferred ? input.candidates.filter((p) => p.goldColor === preferred).length : 0;
  for (const [index, row] of rows.entries()) {
    const candidate = input.candidates.find((p) => p.sku === row.sku);
    if (preferred && candidate && (index < preferredCount) !== (candidate.goldColor === preferred))
      throw new Error("invalid_preference_tier");
    if (
      !candidate ||
      seen.has(row.sku) ||
      row.rank !== index + 1 ||
      !groundedReason(row.reason, evidence(candidate, input).reasons)
    )
      throw new Error("invalid_ranking");
    seen.add(row.sku);
  }
  return rows;
}

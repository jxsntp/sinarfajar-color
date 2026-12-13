import type { Candidate } from "../catalog/service";
import type { FaceShape } from "../color-analysis/face-shape";
import { jewelryCategory } from "./jewelry-categories";

/**
 * How well an earring or necklace balances the customer's estimated face shape, from the product's standard
 * attributes (jenis, bentuk, arah bentuk). This follows the usual stylist rule of balance:
 * round or wide faces take vertical, elongating pieces; long faces take horizontal, widening ones; an angular
 * jaw takes curved shapes; a heart face takes pieces that widen at the bottom; an oval face needs no adjustment.
 * It is a styling convention, not a measured outcome, so its weight (`face`, default 2) stays below the
 * customer's explicit choices. Other categories (rings, bracelets) do not frame the face and score 0.
 */
export type FaceFit = { score: number; reason?: string };
type Attributes = Pick<Candidate, "category"> & Partial<Pick<Candidate, "jewelryType" | "shape" | "direction">>;

const reasons = {
  round: "Its long, vertical line balances the soft width of your face.",
  long: "Its wider, horizontal line balances the length of your face.",
  square: "Its curved shape softens the strong angles of your jaw.",
  heart: "Its shape widens toward the bottom, balancing your narrower chin.",
} as const;
export const faceFitReasons = Object.values(reasons);

const curved = ["round", "oval", "circle", "teardrop"];

export function faceFit(product: Attributes, shape: FaceShape | null | undefined): FaceFit {
  if (!shape || shape === "oval") return { score: 0 };
  const category = jewelryCategory(product.category);
  if (category !== "earring" && category !== "necklace") return { score: 0 };
  const { jewelryType: type, shape: form, direction } = product;
  let score = 0;
  if (shape === "round") {
    score = direction === "vertical" ? 1 : direction === "balanced" ? 0.4 : 0;
    if (type === "drop" || type === "pendant") score = Math.max(score, 0.8);
    if (type === "collar" || form === "round" || form === "circle") score = Math.min(score, 0.2);
  } else if (shape === "long") {
    score = direction === "horizontal" ? 1 : direction === "balanced" ? 0.5 : 0;
    if (type === "stud" || type === "hoop" || type === "collar") score = Math.max(score, 0.8);
    if (direction === "vertical") score = Math.min(score, 0.2);
  } else if (shape === "square") {
    score = form && curved.includes(form) ? 1 : form === "square" ? 0 : 0.4;
    if (type === "hoop") score = Math.max(score, 0.8);
  } else if (shape === "heart") {
    score = form === "teardrop" ? 1 : type === "drop" ? 0.7 : type === "collar" ? 0.6 : 0.3;
  }
  return { score, reason: score >= 0.5 ? reasons[shape] : undefined };
}

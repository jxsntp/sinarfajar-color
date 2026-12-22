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
 *
 * A piece tagged with the face shapes it is styled for (`faceShapes`, from the supplier's styling guide) is
 * judged by that tag alone, in every category, since the whole set was designed for those faces (2026-12-17).
 */
export type FaceFit = { score: number; reason?: string };
type Attributes = Pick<Candidate, "category"> & Partial<Pick<Candidate, "jewelryType" | "shape" | "direction" | "faceShapes">>;

/** Why a shape the styling rules matched goes with each face shape. */
const whys: Record<FaceShape, string> = {
  oval: "soft lines keep its natural harmony", round: "graceful lines add definition to your soft curves",
  square: "gentle lines soften your defined jawline", heart: "it balances your delicate chin",
  long: "it balances your graceful length", diamond: "it softens the angles around your cheekbones",
  pear: "it balances your elegant jawline",
};
const designs: Record<string, string> = {
  round: "soft, round shape", circle: "soft, round shape", oval: "smooth oval shape", teardrop: "graceful teardrop shape",
  wave: "gentle, flowing shape", link: "open, linked design",
  flower: "soft flower shape", fan: "soft fan shape", marquise: "slim marquise shape", leaf: "light leaf shape", triangle: "neat triangle shape",
};
/** A ring or bracelet cannot do anything for the face itself; it belongs to the set styled for that face. */
const faceReason = (shape: FaceShape, { category, shape: form }: Attributes) =>
  "Its " + ((form && designs[form]) || "design") + " " +
  (["ring", "bracelet"].includes(jewelryCategory(category) ?? "") ? "follows the same lines that suit your face" : "suits your face because " + whys[shape]) + ".";

const curved = ["round", "oval", "circle", "teardrop"];

export function faceFit(product: Attributes, shape: FaceShape | null | undefined): FaceFit {
  if (!shape) return { score: 0 };
  if (product.faceShapes?.length)
    return product.faceShapes.includes(shape) ? { score: 1, reason: faceReason(shape, product) } : { score: 0 };
  // No line-and-shape rule for these: untagged pieces neither help nor hurt.
  if (shape === "oval" || shape === "diamond" || shape === "pear") return { score: 0 };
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
  return { score, reason: score >= 0.5 ? faceReason(shape, product) : undefined };
}

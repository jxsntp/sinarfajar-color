import type { FeatureSummary } from "./face-geometry";

/**
 * Estimated face shape from the kiosk camera's face proportions (decision 2026-12-13).
 *
 * The thresholds are centered on MediaPipe's canonical face mesh, the average face the landmark model is built
 * on, measured with `faceGeometry`: length to cheekbone width 1.15, jaw 0.78 and forehead 0.82 of cheekbone width,
 * chin 0.30, jaw angle 132°. That average face reads as oval; the other shapes are clear departures from it.
 * They are provisional styling categories, not validated measurements, and are to be tuned with staff
 * judgements during UAT (the localhost readout shows the measured proportions).
 *
 * v2 (2026-12-17) adds diamond (cheekbones clearly widest, forehead and jaw both narrower, narrow chin) and pear
 * (a jaw clearly wider than the forehead), to match the supplier's styling sets. The forehead is measured at the
 * brow line, not the hairline, so pear and heart are the least certain calls. Reports read with v1 stay valid.
 */
export const faceShapes = ["oval", "round", "square", "heart", "long", "diamond", "pear"] as const;
export type FaceShape = (typeof faceShapes)[number];
export const faceShapeMethod = "face-shape-v2";
export const faceShapeMethods = ["face-shape-v1", faceShapeMethod] as const;

export const faceShapeLimits = {
  /** Fewest neutral, steady frames before a shape is estimated. */
  minFrames: 5,
  /** Length to cheekbone width at or above this reads as long. */
  long: 1.29,
  /** At or below this, with a soft jaw, reads as round. */
  round: 1.06,
  /** Jaw angle (degrees) at or above this counts as a soft, rounded jaw. */
  softJaw: 132,
  /** Jaw width (fraction of cheekbone width) at or above this reads as square. */
  squareJaw: 0.85,
  /** Forehead width over jaw width at or above this, with a narrow chin, reads as heart. */
  heartTaper: 1.18,
  narrowChin: 0.3,
  /** Jaw width over forehead width at or above this reads as pear (triangle). */
  pearFlare: 1.12,
  /** Forehead and jaw (fractions of cheekbone width) both at or below these, with a narrow chin, read as diamond. */
  diamondForehead: 0.76,
  diamondJaw: 0.74,
} as const;

type Proportions = { length: number; jaw: number; forehead: number; chin: number; jawAngle: number };
const keys: Record<keyof Proportions, string> = {
  length: "geometry.lengthToWidth", jaw: "geometry.widths.jaw", forehead: "geometry.widths.forehead",
  chin: "geometry.widths.chin", jawAngle: "geometry.jawAngle",
};

export function classifyProportions(p: Proportions): FaceShape {
  const l = faceShapeLimits;
  if (p.length >= l.long) return "long";
  if (p.jaw / p.forehead >= l.pearFlare) return "pear";
  if (p.jaw >= l.squareJaw && p.jawAngle < l.softJaw) return "square";
  if (p.forehead / p.jaw >= l.heartTaper && p.chin <= l.narrowChin) return "heart";
  if (p.forehead <= l.diamondForehead && p.jaw <= l.diamondJaw && p.chin <= l.narrowChin) return "diamond";
  if (p.length <= l.round && p.jawAngle >= l.softJaw) return "round";
  return "oval";
}

/**
 * The face shape, or null when too few frames were steady or the reading sits so close to a boundary that the
 * frame-to-frame spread could change it.
 */
export function estimateFaceShape(features: FeatureSummary): FaceShape | null {
  const read = Object.fromEntries(Object.entries(keys).map(([name, key]) => [name, features[key]])) as
    Record<keyof Proportions, FeatureSummary[string] | undefined>;
  const values = Object.values(read);
  if (values.some((value) => !value || value.frames < faceShapeLimits.minFrames)) return null;
  const median = Object.fromEntries(Object.entries(read).map(([name, value]) => [name, value!.median])) as Proportions;
  const shape = classifyProportions(median);
  for (const name of Object.keys(read) as (keyof Proportions)[])
    for (const sign of [-1, 1])
      if (classifyProportions({ ...median, [name]: median[name] + sign * read[name]!.spread }) !== shape) return null;
  return shape;
}

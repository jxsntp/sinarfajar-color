import { describe, expect, it } from "vitest";
import { classifyProportions, estimateFaceShape } from "@/domains/color-analysis/face-shape";
import type { FeatureSummary } from "@/domains/color-analysis/face-geometry";
import { faceFit } from "@/domains/recommendations/face-fit";
import { evidence, rulesEngine } from "@/domains/recommendations/engines";
import { stylingReason } from "@/domains/recommendations/reason-copy";
import { weights } from "@/domains/catalog/input";
import type { Candidate } from "@/domains/catalog/service";

// MediaPipe's canonical (average) face, measured with faceGeometry.
const average = { length: 1.15, jaw: 0.78, forehead: 0.82, chin: 0.3, jawAngle: 132.2 };
const summary = (p: typeof average, spread = 0.005, frames = 8): FeatureSummary => ({
  "geometry.lengthToWidth": { median: p.length, spread, frames },
  "geometry.widths.jaw": { median: p.jaw, spread, frames },
  "geometry.widths.forehead": { median: p.forehead, spread, frames },
  "geometry.widths.chin": { median: p.chin, spread, frames },
  "geometry.jawAngle": { median: p.jawAngle, spread: spread * 100, frames },
});

describe("face shape estimate", () => {
  it("reads the average face as oval and clear departures as the other shapes", () => {
    expect(classifyProportions(average)).toBe("oval");
    expect(classifyProportions({ ...average, length: 1.36 })).toBe("long");
    expect(classifyProportions({ ...average, length: 1.0, jawAngle: 138 })).toBe("round");
    expect(classifyProportions({ ...average, jaw: 0.9, jawAngle: 124 })).toBe("square");
    expect(classifyProportions({ ...average, jaw: 0.68, forehead: 0.84, chin: 0.27 })).toBe("heart");
  });
  it("needs enough steady frames and a reading clear of the boundaries", () => {
    expect(estimateFaceShape(summary(average))).toBe("oval");
    expect(estimateFaceShape(summary({ ...average, length: 1.36 }))).toBe("long");
    expect(estimateFaceShape(summary(average, 0.005, 3))).toBeNull();
    // 1.28 is just under the long boundary (1.29); a 0.02 frame-to-frame spread could cross it.
    expect(estimateFaceShape(summary({ ...average, length: 1.28 }, 0.02))).toBeNull();
    expect(estimateFaceShape({})).toBeNull();
  });
});

const piece = (over: Partial<Candidate>): Candidate => ({
  id: over.sku ?? "x", sku: "X", name: "Piece", category: "earring", brand: "SF", goldColor: "yellow", purity: null,
  price: null, currency: "IDR", weightGrams: null, gemstones: null, styleTags: [], occasionTags: [], photoPath: null,
  ...over,
} as Candidate);

describe("face fit", () => {
  const drop = piece({ sku: "DROP", jewelryType: "drop", direction: "vertical", shape: "teardrop" });
  const stud = piece({ sku: "STUD", jewelryType: "stud", direction: "balanced", shape: "round" });
  const collar = piece({ sku: "COLLAR", category: "necklace", jewelryType: "collar", direction: "horizontal", shape: "square" });
  const ring = piece({ sku: "RING", category: "ring", direction: "vertical" });
  it("balances the face with the piece's line and shape, and ignores rings and oval faces", () => {
    expect(faceFit(drop, "round").score).toBe(1);
    expect(faceFit(collar, "round").score).toBeLessThan(0.5);
    expect(faceFit(collar, "long").score).toBe(1);
    expect(faceFit(drop, "long").score).toBeLessThan(0.5);
    expect(faceFit(stud, "square").score).toBe(1);
    expect(faceFit(collar, "square").score).toBe(0);
    expect(faceFit(drop, "heart").score).toBe(1);
    expect(faceFit(ring, "round")).toEqual({ score: 0 });
    expect(faceFit(drop, "oval")).toEqual({ score: 0 });
    expect(faceFit(drop, null)).toEqual({ score: 0 });
  });
  it("ranks the piece that suits the face first and explains why, in Indonesian too", async () => {
    const palette = { version: null, method: null, quality: null, source: "camera_trial" as const, toneGroups: [], swatches: [], faceShape: "long" as const };
    const input = { candidates: [drop, stud], preferences: {}, weights, color: null, palette };
    expect(evidence(stud, input).score).toBeGreaterThan(evidence(drop, input).score);
    const { items } = await rulesEngine.rank(input);
    expect(items[0].sku).toBe("STUD");
    expect(items[0].reason).toContain("balances the length of your face");
    expect(stylingReason(items[0].reason, "id-ID")).toContain("menyeimbangkan wajah Anda yang panjang");
  });
});

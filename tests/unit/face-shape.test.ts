import { describe, expect, it } from "vitest";
import { classifyProportions, estimateFaceShape } from "@/domains/color-analysis/face-shape";
import type { FeatureSummary } from "@/domains/color-analysis/face-geometry";
import { faceFit } from "@/domains/recommendations/face-fit";
import { evidence, rulesEngine, selectCandidates } from "@/domains/recommendations/engines";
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
    // v2: a jaw clearly wider than the forehead, and cheekbones clearly wider than both.
    expect(classifyProportions({ ...average, jaw: 0.88, forehead: 0.76 })).toBe("pear");
    expect(classifyProportions({ ...average, jaw: 0.9, forehead: 0.83, jawAngle: 124 })).toBe("square");
    expect(classifyProportions({ ...average, jaw: 0.7, forehead: 0.74, chin: 0.27 })).toBe("diamond");
    expect(classifyProportions({ ...average, jaw: 0.7, forehead: 0.74, chin: 0.34 })).toBe("oval");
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
    expect(items[0].reason).toContain("balances your graceful length");
    expect(stylingReason(items[0].reason, "id-ID")).toContain("bentuknya yang panjang dan anggun");
  });
});

describe("face shapes a piece is styled for", () => {
  const set = (face: string, gold: string, suffix: string) => (["earring", "necklace", "ring", "bracelet"] as const).map((category) =>
    piece({ sku: face + "-" + gold + "-" + category + suffix, category, goldColor: gold, faceShapes: [face] }));
  it("decides the face fit in every category, oval included, and overrides the line-and-shape rules", () => {
    const ring = piece({ sku: "R", category: "ring", faceShapes: ["oval"] });
    expect(faceFit(ring, "oval")).toEqual({ score: 1, reason: expect.stringContaining("follows the same lines that suit your face") });
    const drop = piece({ sku: "D", jewelryType: "drop", direction: "vertical", shape: "teardrop", faceShapes: ["long"] });
    expect(faceFit(drop, "round")).toEqual({ score: 0 });
    expect(stylingReason(faceFit(drop, "long").reason!, "id-ID")).toContain("cocok untuk wajah Anda");
  });
  it("picks from the set styled for the customer's face, in the season's gold", async () => {
    const pieces = [...set("round", "yellow", ""), ...set("long", "yellow", ""), ...set("long", "white", ""),
      piece({ sku: "BOLD", category: "earring", goldColor: "yellow", profile: "bold", hasStone: true }),
      piece({ sku: "STUD", category: "earring", goldColor: "yellow", jewelryType: "stud", direction: "horizontal", profile: "bold" })];
    const palette = { version: null, method: null, quality: null, source: "camera_trial" as const, toneGroups: [], swatches: [],
      faceShape: "long" as const, season: "dark-winter" as const, categoryCoverage: true as const };
    async function* pages() { yield pieces; }
    const chosen = await selectCandidates(pages(), { preferences: { preferredGold: "yellow" }, weights, color: null, palette }, 24);
    expect(chosen.slice(0, 4).map((p) => p.sku).sort()).toEqual(set("long", "yellow", "").map((p) => p.sku).sort());
  });
  it("gives two pieces of every category: the best gold, then the season's next gold", async () => {
    const pieces = [...set("long", "yellow", ""), ...set("long", "rose", ""), ...set("long", "white", ""), ...set("round", "white", "")];
    const palette = { version: null, method: null, quality: null, source: "camera_trial" as const, toneGroups: [], swatches: [],
      faceShape: "long" as const, season: "dark-winter" as const, categoryCoverage: true as const };
    const input = { preferences: { preferredGold: "white" }, weights, color: null, palette };
    async function* pages() { yield pieces.slice(0, 5); yield pieces.slice(5); }
    const candidates = await selectCandidates(pages(), input, 24);
    const { items } = await rulesEngine.rank({ ...input, candidates });
    const skus = items.map((i) => i.sku);
    expect(skus.slice(0, 4).sort()).toEqual(set("long", "white", "").map((p) => p.sku).sort());
    expect(skus.slice(4).sort()).toEqual(set("long", "rose", "").map((p) => p.sku).sort());
    expect(items.map((i) => i.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(stylingReason(items[4].reason, "id-ID")).toContain("Warna emasnya adalah pilihan terbaik kedua untuk Anda.");
  });
  it("never fills a category with the season's third gold", async () => {
    const pieces = [...set("long", "yellow", ""), ...set("long", "white", "")];
    const palette = { version: null, method: null, quality: null, source: "camera_trial" as const, toneGroups: [], swatches: [],
      faceShape: "long" as const, season: "dark-winter" as const, categoryCoverage: true as const };
    const input = { preferences: { preferredGold: "white" }, weights, color: null, palette };
    async function* pages() { yield pieces; }
    const candidates = await selectCandidates(pages(), input, 24);
    expect(candidates.map((p) => p.goldColor)).toEqual(["white", "white", "white", "white"]);
  });
});

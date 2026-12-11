import { describe, expect, it } from "vitest";
import { styleFit } from "@/domains/recommendations/style-fit";
import { evidence } from "@/domains/recommendations/engines";
import { weights } from "@/domains/catalog/input";
import type { Candidate } from "@/domains/catalog/service";

const product = (extra: Partial<Candidate>): Candidate => ({
  id: "p", sku: "X1", name: "Test", category: "earring", brand: "SF", goldColor: "yellow", purity: null,
  price: "100000.00", currency: "IDR", weightGrams: null, gemstones: null, styleTags: [], occasionTags: [],
  photoPath: null, ...extra,
});

describe("styleFit", () => {
  it("favors bold pieces for high-contrast seasons and fine pieces for light or soft ones", () => {
    expect(styleFit({ profile: "bold" }, "bright-winter").score).toBeGreaterThan(0.8);
    expect(styleFit({ profile: "bold" }, "light-summer").score).toBe(0);
    expect(styleFit({ profile: "thin" }, "light-summer").score).toBeGreaterThan(0.8);
    expect(styleFit({ profile: "thin" }, "dark-winter").score).toBeLessThan(0.3);
  });
  it("favors stones for clear coloring and soft finishes for muted coloring", () => {
    expect(styleFit({ hasStone: true }, "bright-spring").reason).toContain("sparkle");
    expect(styleFit({ hasStone: true }, "soft-autumn").score).toBe(0);
    expect(styleFit({ finish: "matte" }, "soft-summer").reason).toContain("soft finish");
  });
  it("scores nothing without a season or without attributes", () => {
    expect(styleFit({ profile: "bold" }, undefined)).toEqual({ score: 0 });
    expect(styleFit({}, "true-autumn")).toEqual({ score: 0 });
  });
  it("adds the style fit to ranking evidence with a grounded reason", () => {
    const palette = { version: null, method: null, quality: null, source: "camera_trial" as const, toneGroups: [],
      swatches: [], categoryCoverage: true as const, season: "bright-winter" as const };
    const input = { candidates: [], preferences: { preferredGold: "white" }, color: null, palette, weights };
    const bold = evidence(product({ profile: "bold", hasStone: true }), input);
    const thin = evidence(product({ profile: "thin" }), input);
    expect(bold.score).toBeGreaterThan(thin.score);
    expect(bold.reasons).toContain("Its bold presence suits the strong contrast of your coloring.");
  });
});

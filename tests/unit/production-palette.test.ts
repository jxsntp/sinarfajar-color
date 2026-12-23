import { afterEach, expect, it, vi } from "vitest";
import { resolvePaletteContext } from "@/domains/recommendations/palette-evidence";
import { paletteSnapshot, paletteVersion, swatchesFor } from "@/domains/color-analysis/swatches";

afterEach(() => vi.unstubAllEnvs());

const analysis = {
  paletteVersion, source: "MANUAL", profile: null, methodVersion: "season-test", quality: "stable", toneGroups: ["dull", "dark"],
  paletteSnapshot: {
    kind: "camera-trial", gold: "white", season: "deep-summer", face: { shape: "oval", method: "face-shape-v2" },
    swatches: paletteSnapshot(swatchesFor(paletteVersion)!.slice(0, 3)),
  },
};

it("keeps the season and face shape in production, where unapproved sample colors are left out", () => {
  vi.stubEnv("APP_ENV", "production");
  expect(resolvePaletteContext({ preferredGold: "white" }, analysis)).toMatchObject({
    swatches: [], season: "deep-summer", faceShape: "oval", categoryCoverage: true, source: "camera_trial",
  });
});

it("still has no context in production without a season result", () => {
  vi.stubEnv("APP_ENV", "production");
  expect(resolvePaletteContext({ preferredGold: "white" }, null)).toBeNull();
});

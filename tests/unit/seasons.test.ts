import { describe, expect, it } from "vitest";
import { skinFeatures } from "@/domains/color-analysis/measurement";
import {
  avoidColors, classifySeason, prototype, seasonAxes, seasonFor, seasonIds, seasonTones, type SeasonAxes,
} from "@/domains/color-analysis/seasons";
import type { Lab } from "@/domains/color-analysis/swatches";

/** Builds the capture values that produce the given axes, by inverting seasonAxes. */
function inputFor({ temperature, depth, clarity }: SeasonAxes) {
  const hue = 57 + 7 * temperature;
  // Solve skin L* and contrast together: pick contrast from clarity at a chroma of 20, then L* from depth.
  const contrast = 0.24 + clarity / 0.6 * 0.1;
  const lightness = (depth + 0.7 * 6 + 0.3 * 35 / 12) / (0.07 + 0.3 * (1 - contrast) / (1 + contrast) / 12);
  const chroma = 20;
  const lab: Lab = [lightness, chroma * Math.cos(hue * Math.PI / 180), chroma * Math.sin(hue * Math.PI / 180)];
  return { skin: skinFeatures(lab), contrast };
}

describe("16-season classification", () => {
  it("defines sixteen seasons, each with ten colors, a metal and two tone groups", () => {
    expect(seasonIds).toHaveLength(16);
    for (const id of seasonIds) {
      const season = seasonFor(id);
      expect(season.colors).toHaveLength(10);
      expect(new Set(season.colors.map(({ hex }) => hex)).size).toBe(10);
      expect(season.colors.every(({ hex }) => /^#[0-9A-F]{6}$/i.test(hex))).toBe(true);
      const tones = seasonTones(id);
      expect(new Set(tones).size).toBe(2);
      expect(avoidColors(id)).toHaveLength(4);
    }
  });

  it("recovers the axes from the capture values", () => {
    const axes = { temperature: 0.6, depth: -0.4, clarity: 0.3 };
    const measured = seasonAxes(inputFor(axes));
    expect(measured.temperature).toBeCloseTo(axes.temperature, 5);
    expect(measured.depth).toBeCloseTo(axes.depth, 5);
    expect(measured.clarity).toBeCloseTo(axes.clarity, 5);
  });

  it("classifies every season's prototype as that season", () => {
    for (const id of seasonIds) {
      const result = classifySeason(inputFor(prototype(id)))!;
      expect(result.season).toBe(id);
      expect(result.ranked[0].distance).toBeCloseTo(0, 5);
      expect(result.ranked).toHaveLength(3);
    }
  });

  it("separates warm from cool and light from deep", () => {
    expect(seasonFor(classifySeason(inputFor({ temperature: 1.2, depth: 1, clarity: 0.4 }))!.season).family).toBe("spring");
    expect(seasonFor(classifySeason(inputFor({ temperature: -1.2, depth: 0.8, clarity: -0.6 }))!.season).family).toBe("summer");
    expect(seasonFor(classifySeason(inputFor({ temperature: 1, depth: -1, clarity: -0.6 }))!.season).family).toBe("autumn");
    expect(seasonFor(classifySeason(inputFor({ temperature: -1, depth: -1, clarity: 0.8 }))!.season).family).toBe("winter");
  });

  it("marks a face between two prototypes as close", () => {
    const a = prototype("soft-summer"), b = prototype("true-summer");
    const midway = { temperature: (a.temperature + b.temperature) / 2, depth: (a.depth + b.depth) / 2, clarity: (a.clarity + b.clarity) / 2 };
    expect(classifySeason(inputFor(midway))!.confidence).toBe("close");
    expect(classifySeason(inputFor(prototype("dark-winter")))!.confidence).toBe("clear");
  });

  it("returns null for unusable measurements", () => {
    expect(classifySeason({ skin: skinFeatures([Number.NaN, 10, 15]), contrast: 0.2 })).toBeNull();
  });

  it("maps variants to library tones and metals", () => {
    expect(seasonTones("light-spring")).toEqual(["pale", "vivid"]);
    expect(seasonTones("dark-autumn")).toEqual(["dark", "dull"]);
    expect(seasonTones("bright-winter")).toEqual(["vivid", "dark"]);
    expect(seasonTones("soft-summer")).toEqual(["dull", "pale"]);
    expect(seasonFor("true-autumn").metal).toBe("yellow");
    expect(seasonFor("light-summer").metal).toBe("white");
    expect(seasonFor("soft-autumn").metal).toBe("rose");
  });
});

describe("hair and eyes", () => {
  const face = inputFor({ temperature: 0.4, depth: 0, clarity: 0 });
  it("deepens the result for darker hair and eyes", () => {
    const light = seasonAxes({ ...face, hair: 45, eyes: 45 });
    const dark = seasonAxes({ ...face, hair: 15, eyes: 20 });
    expect(dark.depth).toBeLessThan(light.depth);
    expect(dark.temperature).toBe(light.temperature);
  });
  it("raises clarity for stronger skin-to-hair and skin-to-eye contrast", () => {
    expect(seasonAxes({ ...face, hair: 15, eyes: 18 }).clarity)
      .toBeGreaterThan(seasonAxes({ ...face, hair: 40, eyes: 40 }).clarity);
  });
  it("falls back to brows when hair and eyes are unmeasured", () => {
    expect(seasonAxes({ ...face, hair: null, eyes: null })).toEqual(seasonAxes(face));
  });
});

describe("ui_interaction events", () => {
  it("require a slug target, and other events may not carry one", async () => {
    const { eventInput } = await import("@/domains/analytics/events");
    const base = { id: "7f1b6f0e-4a8e-4b8a-9a55-4c8a4f1b2c3d", occurredAt: new Date().toISOString() };
    expect(eventInput.safeParse({ ...base, name: "ui_interaction", target: "camera-start" }).success).toBe(true);
    expect(eventInput.safeParse({ ...base, name: "ui_interaction" }).success).toBe(false);
    expect(eventInput.safeParse({ ...base, name: "ui_interaction", target: "Hello World" }).success).toBe(false);
    expect(eventInput.safeParse({ ...base, name: "qr_displayed", target: "camera-start" }).success).toBe(false);
    // Loading the events module pulls in the database client, which can exceed 5 s while the full suite runs.
  }, 30000);
});

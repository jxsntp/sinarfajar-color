import { describe, expect, it } from "vitest";
import { cameraAgreement, drapeShortlist, nextDrape, type DrapePick } from "@/domains/color-analysis/season-draping";
import { isWarm, prototype, type SeasonId } from "@/domains/color-analysis/seasons";

/** Runs the comparison with a picker that answers each pair, and returns the seasons shown and the result. */
function drape(camera: SeasonId, pick: (pair: [SeasonId, SeasonId], round: number) => DrapePick) {
  const list = drapeShortlist(prototype(camera));
  const picks: DrapePick[] = [];
  const shown: [SeasonId, SeasonId][] = [];
  for (;;) {
    const next = nextDrape(list, picks);
    if ("season" in next) return { list, shown, season: next.season };
    shown.push(next.pair);
    picks.push(pick(next.pair, next.round));
  }
}

describe("season draping", () => {
  it("shortlists the three nearest warm and cool seasons around the camera's estimate", () => {
    const list = drapeShortlist(prototype("deep-summer"));
    expect(list.camera).toBe("deep-summer");
    expect(list.cool[0]).toBe("deep-summer");
    expect(list.warm).toHaveLength(3);
    expect(list.warm.every(isWarm)).toBe(true);
    expect(list.cool.some(isWarm)).toBe(false);
  });

  it("always compares warm against cool first, so a wrong temperature can be corrected", () => {
    const { shown, season, list } = drape("deep-summer", (pair, round) => round === 1 ? pair.find(isWarm)! : null);
    expect(shown[0].filter(isWarm)).toHaveLength(1);
    expect(isWarm(season)).toBe(true);
    expect(season).toBe(list.warm[0]);
    expect(cameraAgreement(list.camera, season)).toBe("overruled");
  });

  it("keeps the camera's order when both sides look the same", () => {
    const { shown, season } = drape("light-spring", () => null);
    expect(shown).toHaveLength(3);
    expect(season).toBe("light-spring");
    expect(cameraAgreement("light-spring", season)).toBe("confirmed");
  });

  it("lets the third comparison choose the third-nearest season of the chosen temperature", () => {
    const { season, list } = drape("true-autumn", (pair, round) => round === 3 ? pair[1] : pair.find((id) => id === "true-autumn") ?? pair[0]);
    expect(season).toBe(list.warm[2]);
    expect(cameraAgreement("true-autumn", season)).toBe("split");
  });

  it("shows the camera's season on alternating sides", () => {
    const { shown } = drape("soft-winter", () => null);
    expect(shown[0][0]).toBe("soft-winter");
    expect(shown[1][1]).toBe("soft-winter");
    expect(shown[2][0]).toBe("soft-winter");
  });

  it("rejects a malformed shortlist", () => {
    expect(() => nextDrape({ warm: ["light-spring"], cool: [], camera: "light-spring" }, [])).toThrow();
  });
});

describe("recheckShortlist", () => {
  it("leaves out the rejected season and still offers three of each temperature", async () => {
    const { recheckShortlist, drapeShortlist, nextDrape } = await import("@/domains/color-analysis/season-draping");
    const axes = { temperature: 0.6, depth: 0.5, clarity: 0.2 };
    const first = drapeShortlist(axes);
    const again = recheckShortlist(axes, first.camera);
    expect([...again.warm, ...again.cool]).not.toContain(first.camera);
    expect(again.warm).toHaveLength(3);
    expect(again.cool).toHaveLength(3);
    expect(again.camera).not.toBe(first.camera);
    expect("pair" in nextDrape(again, [])).toBe(true);
  });
});

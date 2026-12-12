import { describe, expect, it } from "vitest";
import { regionInPreview } from "@/app/(experience)/kiosk/preview-geometry";
import { grayReferenceRegion } from "@/domains/color-analysis/stations";

const hd = { width: 1280, height: 720 };

describe("gray card square in the camera preview", () => {
  it("mirrors the frame region when the preview shows the whole frame", () => {
    const box = regionInPreview(grayReferenceRegion, hd, { width: 640, height: 360 })!;
    // The card on the camera's right appears on the customer's left in a mirror.
    expect(box.left).toBeCloseTo(1 - 0.72 - 0.125);
    expect(box.top).toBeCloseTo(0.69);
    expect(box.width).toBeCloseTo(0.125);
    expect(regionInPreview(grayReferenceRegion, hd, { width: 640, height: 360 }, false)!.left).toBeCloseTo(0.72);
  });

  it("accounts for the crop of a narrower preview", () => {
    // A 4:3 preview of a 16:9 frame crops an eighth of the width from each side.
    const box = regionInPreview(grayReferenceRegion, hd, { width: 480, height: 360 })!;
    expect(box.left).toBeCloseTo((0.155 * 640 - 80) / 480);
    expect(box.width).toBeCloseTo((0.125 * 640) / 480);
  });

  it("hides the square when the crop cuts it off", () => {
    // A tall 4:5 mirror shows only the middle of a wide frame.
    expect(regionInPreview(grayReferenceRegion, hd, { width: 400, height: 500 })).toBeNull();
    expect(regionInPreview(grayReferenceRegion, { width: 0, height: 0 }, { width: 400, height: 500 })).toBeNull();
  });
});

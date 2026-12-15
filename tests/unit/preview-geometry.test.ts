import { describe, expect, it } from "vitest";
import { placeInPreview, regionInPreview, placement, lighting } from "@/app/(experience)/kiosk/preview-geometry";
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

it("places a face that is partly outside a tall mirror, mirrored like the preview", () => {
  // A 16:9 camera frame shown in a 4:5 mirror crops the sides; a face near the left edge of the camera
  // appears near the right edge of the mirrored preview and may extend past it.
  const video = { width: 1280, height: 720 }, box = { width: 400, height: 500 };
  const face = placeInPreview([0.1, 0.2, 0.2, 0.5], video, box)!;
  expect(face.left + face.width).toBeGreaterThan(1);
  expect(regionInPreview([0.1, 0.2, 0.2, 0.5], video, box)).toBeNull();
  // A centered face stays centered and keeps its proportions in the cropped preview.
  const centered = placeInPreview([0.4, 0.2, 0.2, 0.5], video, box)!;
  expect(centered.left + centered.width / 2).toBeCloseTo(0.5, 5);
  expect(centered.top).toBeCloseTo(0.2, 5);
  expect((centered.width * box.width) / (centered.height * box.height)).toBeCloseTo((0.2 * 1280) / (0.5 * 720), 5);
});

it("unlocks the camera only for a face the measurement can use", () => {
  expect(placement(null)).toBe("none");
  // The reported case: a centered face 16% of the frame wide is too far away to be measured.
  expect(placement([0.42, 0.3, 0.16, 0.28])).toBe("far");
  expect(placement([0.35, 0.22, 0.3, 0.5])).toBe("ok");
  expect(placement([0.62, 0.22, 0.3, 0.5])).toBe("off");
  expect(placement([0.1, 0.05, 0.8, 0.9])).toBe("near");
  // Touching the edge of the frame is off, even when the size is right.
  expect(placement([0.69, 0.25, 0.3, 0.5])).toBe("off");
});

it("asks for softer or more light before measuring a washed-out or dark face", () => {
  const fill = (rgb: [number, number, number], n = 400) => new Uint8ClampedArray(Array.from({ length: n }, () => [...rgb, 255]).flat());
  expect(lighting(fill([196, 150, 128]))).toBe("ok");
  expect(lighting(fill([110, 78, 62]))).toBe("ok"); // deep skin in good light is not "dark"
  expect(lighting(fill([70, 48, 40]))).toBe("ok");
  expect(lighting(fill([250, 246, 244]))).toBe("bright");
  expect(lighting(fill([30, 22, 18]))).toBe("dark");
});

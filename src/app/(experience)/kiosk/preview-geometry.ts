export type Size = { width: number; height: number };
/** A box as fractions of the preview: left, top, width and height. */
export type PreviewBox = { left: number; top: number; width: number; height: number };

/**
 * Where a region of the camera frame appears in a preview that shows the video with
 * `object-fit: cover`, optionally mirrored. Returns null when any part of the region is cropped out,
 * so the preview never asks the customer to hold something where the camera cannot see it.
 */
export function regionInPreview(
  [x, y, w, h]: readonly [number, number, number, number],
  video: Size,
  box: Size,
  mirrored = true,
): PreviewBox | null {
  if (!video.width || !video.height || !box.width || !box.height) return null;
  const scale = Math.max(box.width / video.width, box.height / video.height);
  const shown = { width: video.width * scale, height: video.height * scale };
  const offset = { x: (shown.width - box.width) / 2, y: (shown.height - box.height) / 2 };
  const fromLeft = mirrored ? 1 - x - w : x;
  const result = {
    left: (fromLeft * shown.width - offset.x) / box.width,
    top: (y * shown.height - offset.y) / box.height,
    width: (w * shown.width) / box.width,
    height: (h * shown.height) / box.height,
  };
  const inside = result.left >= -1e-9 && result.top >= -1e-9 &&
    result.left + result.width <= 1 + 1e-9 && result.top + result.height <= 1 + 1e-9;
  return inside ? result : null;
}

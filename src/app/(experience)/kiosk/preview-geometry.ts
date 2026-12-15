export type Size = { width: number; height: number };
/** A box as fractions of the preview: left, top, width and height. */
export type PreviewBox = { left: number; top: number; width: number; height: number };

/**
 * Where a region of the camera frame appears in a preview that shows the video with
 * `object-fit: cover`, optionally mirrored. Parts of the region may fall outside the preview.
 */
export function placeInPreview(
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
  return {
    left: (fromLeft * shown.width - offset.x) / box.width,
    top: (y * shown.height - offset.y) / box.height,
    width: (w * shown.width) / box.width,
    height: (h * shown.height) / box.height,
  };
}

/**
 * Like `placeInPreview`, but returns null when any part of the region is cropped out,
 * so the preview never asks the customer to hold something where the camera cannot see it.
 */
export function regionInPreview(
  region: readonly [number, number, number, number],
  video: Size,
  box: Size,
  mirrored = true,
): PreviewBox | null {
  const result = placeInPreview(region, video, box, mirrored);
  if (!result) return null;
  const inside = result.left >= -1e-9 && result.top >= -1e-9 &&
    result.left + result.width <= 1 + 1e-9 && result.top + result.height <= 1 + 1e-9;
  return inside ? result : null;
}

/** Whether the customer can start: "none" (no face), "far", "near", "off" (off-center) or "ok". */
export type Placement = "none" | "far" | "near" | "off" | "ok";

/**
 * Judges a tracked face box (fractions of the camera frame) against what the measurement accepts:
 * it rejects faces narrower than a sixth of the frame or touching an edge, so this asks for a margin.
 */
export function placement(box: readonly [number, number, number, number] | null): Placement {
  if (!box) return "none";
  const [x, y, w, h] = box;
  if (w < 0.2 || h < 0.3) return "far";
  if (w > 0.7 || h > 0.85) return "near";
  const cx = x + w / 2, cy = y + h / 2;
  if (Math.abs(cx - 0.5) > 0.15 || Math.abs(cy - 0.5) > 0.18 || x < 0.03 || x + w > 0.97 || y < 0.02 || y + h > 0.98) return "off";
  return "ok";
}

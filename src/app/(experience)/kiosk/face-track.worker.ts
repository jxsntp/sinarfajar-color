import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { lighting, type Lighting } from "./preview-geometry";

/**
 * Finds the face in a preview frame so the kiosk's guide can follow it. Runs on this device only:
 * frames are never stored or sent anywhere, and nothing here feeds the color measurement.
 */
export type TrackCommand = { kind: "frame"; bitmap: ImageBitmap; time: number };
/** The face's bounds as fractions of the frame, or null when there is no single face. */
export type TrackResponse = { kind: "ready" }
  | { kind: "face"; box: [number, number, number, number] | null; light?: Lighting }
  | { kind: "error" };

let model: FaceLandmarker | undefined;
const loading = (async () => {
  const files = await FilesetResolver.forVisionTasks(self.location.origin + "/vision/wasm");
  model = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: self.location.origin + "/vision/face_landmarker-v1.task", delegate: "CPU" },
    canvas: new OffscreenCanvas(1, 1), runningMode: "VIDEO", numFaces: 1,
  });
  self.postMessage({ kind: "ready" } satisfies TrackResponse);
})().catch(() => self.postMessage({ kind: "error" } satisfies TrackResponse));

const canvas = new OffscreenCanvas(320, 240);
const context = canvas.getContext("2d");

self.onmessage = async ({ data }: MessageEvent<TrackCommand>) => {
  const { bitmap, time } = data;
  try {
    await loading;
    if (!model || !context) throw new Error("tracker unavailable");
    // A small frame is plenty to find a face and keeps the tracker light on the kiosk.
    const scale = Math.min(1, 320 / bitmap.width);
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const [face] = model.detectForVideo(canvas, time).faceLandmarks;
    if (!face) { self.postMessage({ kind: "face", box: null } satisfies TrackResponse); return; }
    let left = 1, top = 1, right = 0, bottom = 0;
    for (const { x, y } of face) {
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    // The light is judged on the middle of the face: cheeks and nose, away from hair and background.
    const sx = Math.round((left + (right - left) * 0.25) * canvas.width), sy = Math.round((top + (bottom - top) * 0.4) * canvas.height);
    const sw = Math.max(1, Math.round((right - left) * 0.5 * canvas.width)), sh = Math.max(1, Math.round((bottom - top) * 0.35 * canvas.height));
    const inside = sx >= 0 && sy >= 0 && sx + sw <= canvas.width && sy + sh <= canvas.height;
    const light = inside ? lighting(context.getImageData(sx, sy, sw, sh).data) : undefined;
    self.postMessage({ kind: "face", box: [left, top, right - left, bottom - top], light } satisfies TrackResponse);
  } catch {
    self.postMessage({ kind: "error" } satisfies TrackResponse);
  } finally {
    bitmap.close();
    context?.clearRect(0, 0, canvas.width, canvas.height);
  }
};

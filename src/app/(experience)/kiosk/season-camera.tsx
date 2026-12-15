"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Station } from "@/domains/color-analysis/stations";
import type { TrialResult } from "@/domains/color-analysis/result";
import type { CaptureFailure } from "@/domains/color-analysis/measurement";
import { seasonMethod, type SeasonResult } from "@/domains/color-analysis/seasons";
import type { SeasonText } from "@/domains/sessions/season-copy";
import type { Lab } from "@/domains/color-analysis/swatches";
import { CameraVideo, useCamera } from "./camera-runtime";
import type { TrialDiagnostics } from "./capture.worker";
import { placeInPreview, placement, regionInPreview, type Lighting, type Placement, type PreviewBox, type Size } from "./preview-geometry";
import type { TrackResponse } from "./face-track.worker";

/** How often the guide looks for the face, in milliseconds. */
const trackEvery = 120;

/** Seconds the customer gets to settle before frames are taken. */
const countdownFrom = 3;
const noSubscribe = () => () => {};
const round = (value: number) => Math.round(value * 100) / 100;
const rounded = (value: unknown) => JSON.parse(JSON.stringify(value, (_, item) => typeof item === "number" ? round(item) : item));

/** The measurement JSON behind a season result: the classifier inputs, axes and nearest seasons. */
export type SeasonReadout = ReturnType<typeof readout>;
function readout(season: SeasonResult, diagnostics?: TrialDiagnostics) {
  const summary = diagnostics?.summary;
  return rounded({
    method: seasonMethod,
    season: season.season,
    confidence: season.confidence,
    axes: season.axes,
    nearest: season.ranked,
    capture: summary ? {
      frames: summary.frames, grayCardBalanced: summary.balanced, skinToBrowContrast: summary.contrast,
      skin: summary.skin, hairLightness: summary.hair, irisLightness: summary.eyes,
    } : null,
    frames: diagnostics ? { accepted: diagnostics.accepted, rejected: diagnostics.rejected, neutral: diagnostics.neutralFrames } : null,
    face: diagnostics ? Object.fromEntries(Object.entries(diagnostics.features).map(([key, { median }]) => [key, median])) : null,
  });
}

/** Logs the full readout to the browser console. Nothing here is sent to the server. */
function logReadout(diagnostics: TrialDiagnostics) {
  console.info("[color-season] full readout", JSON.stringify(rounded(diagnostics), null, 2));
}

/** Browser tests set this in development to stand in for a face, which a fake camera cannot provide. */
type FixtureWindow = Window & { __seasonFixture?: { trial: TrialResult; season: SeasonResult; skin?: Lab } };

export function SeasonCamera({ station, text, fixture = false, onFailure, onResult }: {
  station: Station;
  text: SeasonText;
  /** Development only: accept a result from `window.__seasonFixture` instead of measuring. */
  fixture?: boolean;
  onFailure: (reason?: CaptureFailure) => void;
  /** `skin` is the balanced skin color, for ranking colors in whichever season the customer confirms. */
  onResult: (trial: TrialResult, season: SeasonResult, readout: SeasonReadout, skin?: Lab) => void;
}) {
  const { stream, open, capture } = useCamera();
  const video = useRef<HTMLVideoElement | null>(null);
  const alive = useRef(false);
  const [busy, setBusy] = useState(false);
  /** The number on screen while the customer settles; undefined once capture starts. */
  const [count, setCount] = useState<number>();
  // The preview crops the video to fit its frame, so the gray card square is placed from the real sizes.
  const preview = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<{ video: Size; box: Size } | null>(null);
  const measureSizes = useCallback(() => {
    const element = video.current, frame = preview.current;
    if (!element?.videoWidth || !frame) return;
    setSizes({
      video: { width: element.videoWidth, height: element.videoHeight },
      box: { width: frame.clientWidth, height: frame.clientHeight },
    });
  }, []);
  useEffect(() => {
    const frame = preview.current;
    if (!frame) return;
    const observer = new ResizeObserver(measureSizes);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [measureSizes]);
  const setVideo = useCallback((element: HTMLVideoElement | null) => {
    video.current?.removeEventListener("resize", measureSizes);
    video.current = element;
    element?.addEventListener("resize", measureSizes);
    measureSizes();
  }, [measureSizes]);
  // A station that requires the card shows the whole frame, so the square is never cropped out.
  const whole = station.reference?.mode === "required" && sizes
    ? { aspectRatio: sizes.video.width / sizes.video.height } : undefined;
  const card = station.reference && sizes ? regionInPreview(station.reference.region, sizes.video, sizes.box) : null;
  const percent = (value: number) => (value * 100).toFixed(2) + "%";
  // The guide follows the face while the customer settles; it pauses while frames are being measured.
  const [face, setFace] = useState<PreviewBox | null>(null);
  // "loading" until the tracker answers; "off" if it cannot run, and then the customer may start without it.
  const [tracker, setTracker] = useState<"loading" | "on" | "off">("loading");
  const [place, setPlace] = useState<Placement>("none");
  const placeRef = useRef<Placement>("none");
  const [light, setLight] = useState<Lighting>("ok");
  const lightRef = useRef<Lighting>("ok");
  // Only an injected test result skips the placement check; the test build alone does not.
  const testResult = useSyncExternalStore(noSubscribe,
    () => fixture && !!(window as FixtureWindow).__seasonFixture, () => false);
  const trackerRef = useRef<"loading" | "on" | "off">("loading");
  const capturing = busy && count === undefined;
  useEffect(() => {
    if (!stream || capturing) return;
    const worker = new Worker(new URL("./face-track.worker.ts", import.meta.url));
    let stopped = false, waiting = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    worker.onmessage = ({ data }: MessageEvent<TrackResponse>) => {
      if (data.kind === "error") { stopped = true; worker.terminate(); setFace(null); trackerRef.current = "off"; setTracker("off"); return; }
      if (data.kind === "ready") { trackerRef.current = "on"; setTracker("on"); return; }
      waiting = false;
      const judged = placement(data.box);
      const light: Lighting = data.light ?? "ok";
      lightRef.current = light;
      setLight(light);
      placeRef.current = judged;
      setPlace(judged);
      const element = video.current, frame = preview.current;
      if (!data.box || !element?.videoWidth || !frame) { setFace(null); return; }
      // The face mesh runs from mid-forehead to chin; widen it a little so the outline sits around the face.
      const [x, y, w, h] = data.box;
      setFace(placeInPreview([x - w * 0.08, y - h * 0.16, w * 1.16, h * 1.24],
        { width: element.videoWidth, height: element.videoHeight }, { width: frame.clientWidth, height: frame.clientHeight }));
    };
    const tick = async () => {
      if (stopped) return;
      const element = video.current;
      if (!waiting && element && element.readyState >= 2) {
        waiting = true;
        try {
          const bitmap = await createImageBitmap(element);
          if (stopped) bitmap.close();
          else worker.postMessage({ kind: "frame", bitmap, time: performance.now() }, [bitmap]);
        } catch { waiting = false; }
      }
      timer = setTimeout(() => void tick(), trackEvery);
    };
    void tick();
    return () => { stopped = true; clearTimeout(timer); worker.terminate(); };
  }, [stream, capturing]);
  // The outline turns gold, and the button unlocks, only when the face is where the measurement can use it.
  const aligned = tracker === "on" && place === "ok" && light === "ok";
  const canStart = !!stream && (tracker === "off" || aligned);
  const placeHint = tracker !== "on" || aligned ? undefined
    : place === "far" ? text.moveCloser : place === "near" ? text.moveBack : place === "off" ? text.center
    : place === "ok" && light === "bright" ? text.tooBright : place === "ok" && light === "dark" ? text.tooDark : text.findFace;
  useEffect(() => {
    alive.current = true;
    void open(station.camera).catch(() => { if (alive.current) onFailure("camera_denied"); });
    return () => { alive.current = false; };
  }, [open, onFailure, station.camera]);

  async function measure() {
    if (!video.current || busy) return;
    setBusy(true);
    try {
      for (let n = countdownFrom; n > 0; n--) {
        setCount(n);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (!alive.current) return;
        // Moving out of place during the countdown stops it, so no frames are measured off-center.
        if (trackerRef.current === "on" && (placeRef.current !== "ok" || lightRef.current !== "ok") && !testResult) { setCount(undefined); return; }
      }
      setCount(undefined);
      if (!video.current) return;
      const injected = fixture ? (window as FixtureWindow).__seasonFixture : undefined;
      if (injected) {
        onResult(injected.trial, injected.season, readout(injected.season), injected.skin);
        return;
      }
      const value = await capture(video.current, station);
      if (!alive.current) return;
      if (value.kind === "result" && value.diagnostics) logReadout(value.diagnostics);
      if (value.kind !== "result" || value.reason || !value.trial || !value.season) {
        onFailure(value.kind === "result" ? value.reason ?? "unstable" : undefined);
        return;
      }
      onResult(value.trial, value.season, readout(value.season, value.diagnostics), value.skin);
    } catch { if (alive.current) onFailure(); }
    finally { if (alive.current) setBusy(false); }
  }
  return (
    <section className="season-camera" aria-label={text.cameraTitle}>
      <div className="camera-preview" ref={preview} style={whole}>
        {stream && <CameraVideo stream={stream} videoRef={setVideo} />}
        <span aria-hidden className={"face-guide" + (face ? " tracking" : "") + (aligned ? " aligned" : "")}
          style={face ? { left: percent(face.left), top: percent(face.top), width: percent(face.width), height: percent(face.height) } : undefined} />
        {card && <span className="gray-reference" aria-hidden style={{
          left: percent(card.left), top: percent(card.top), width: percent(card.width), height: percent(card.height),
        }} />}
        <span className="camera-dot" aria-hidden />
        {busy && count === undefined && <span className="camera-scan" aria-hidden />}
        {busy && <div className="camera-hold" role="status">
          {count !== undefined && <span key={count} className="camera-count">{count}</span>}
          <p>{text.holdStill}</p>
        </div>}
      </div>
      {card && <p className="gray-card-tip">{text.grayCard}</p>}
      {!busy && <p className="camera-place" role="status">{placeHint ?? (tracker === "loading" && stream ? text.findFace : "")}</p>}
      <button className="action season-analyze" data-track="camera-analyze" disabled={(!canStart && !testResult) || !stream || busy} onClick={() => void measure()}>
        {busy ? (count !== undefined ? text.lookHere : text.analyzing) : text.analyze}
      </button>
    </section>
  );
}

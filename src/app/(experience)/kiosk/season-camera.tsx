"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Station } from "@/domains/color-analysis/stations";
import type { TrialResult } from "@/domains/color-analysis/result";
import type { CaptureFailure } from "@/domains/color-analysis/measurement";
import { seasonMethod, type SeasonResult } from "@/domains/color-analysis/seasons";
import type { SeasonText } from "@/domains/sessions/season-copy";
import type { Lab } from "@/domains/color-analysis/swatches";
import { CameraVideo, useCamera } from "./camera-runtime";
import type { TrialDiagnostics } from "./capture.worker";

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
  const setVideo = useCallback((element: HTMLVideoElement | null) => { video.current = element; }, []);
  useEffect(() => {
    alive.current = true;
    void open(station.camera).catch(() => { if (alive.current) onFailure("camera_denied"); });
    return () => { alive.current = false; };
  }, [open, onFailure, station.camera]);

  async function measure() {
    if (!video.current || busy) return;
    setBusy(true);
    try {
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
      <div className="camera-preview">
        {stream && <CameraVideo stream={stream} videoRef={setVideo} />}
        <span className="face-guide" aria-hidden />
        {station.reference && <span className="gray-reference" aria-hidden />}
        {busy && <span className="camera-scan" aria-hidden />}
      </div>
      {station.reference && <p className="gray-card-tip">{text.grayCard}</p>}
      <button className="action season-analyze" data-track="camera-analyze" disabled={!stream || busy} onClick={() => void measure()}>
        {busy ? text.analyzing : text.analyze}
      </button>
    </section>
  );
}

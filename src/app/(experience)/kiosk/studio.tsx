"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import QRCode from "qrcode";
import Image from "next/image";
import type { messages } from "@/domains/organizations/branding";
import { visibleEvent, recoverEvents } from "@/lib/client-events";
import { useInteractionTracking } from "@/lib/interaction-tracking";
import { Button } from "@/components/ui/button";
import { SeasonAxesView, SeasonResultCard } from "@/components/season";
import { seasonCopy } from "@/domains/sessions/season-copy";
import { seasonFor, seasonIds, type SeasonId, type SeasonResult } from "@/domains/color-analysis/seasons";
import { cameraAgreement, drapeShortlist, recheckShortlist, type DrapePick, type DrapeShortlist } from "@/domains/color-analysis/season-draping";
import { seasonTrial } from "@/domains/color-analysis/trial-ranking";
import type { Lab } from "@/domains/color-analysis/swatches";
import type { Station } from "@/domains/color-analysis/stations";
import type { CaptureFailure } from "@/domains/color-analysis/measurement";
import type { TrialResult } from "@/domains/color-analysis/result";
import { SeasonCamera, type SeasonReadout } from "./season-camera";
import { SeasonDrape } from "./season-drape";
import { AttractShowcase } from "./attract-showcase";
import { AttractBenefits } from "./attract-benefits";
import { AttractLoop } from "./attract-loop";

type Session = {
  sessionId: string;
  credential: string;
  expiresAt: string;
  station: Station;
  /** The camera station for the season analysis, when this kiosk and origin allow it. */
  trialStation?: Station;
  cameraNotice: string;
};
type Step = "privacy" | "camera" | "drape" | "result";
/** The camera's measurement, before the customer confirms a season. */
type Measured = { trial: TrialResult; season: SeasonResult; readout: SeasonReadout; skin?: Lab; shortlist: DrapeShortlist };
/** `trial` is the confirmed season's result; `picks` is empty when the comparison could not run. */
type Outcome = Measured & { picks: DrapePick[]; confirmed: boolean };
/**
 * The customer's answer to "do these colors suit you?". The report is issued only once they accept a
 * result, so the QR always opens the season they are satisfied with; one re-comparison is offered.
 */
type Fit = "pending" | "rejected" | "accepted";

async function post<T>(path: string, credential?: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/kiosk/" + path, {
    method: "POST",
    signal,
    headers: credential ? { Authorization: "Bearer " + credential, "Content-Type": "application/json" } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(String(response.status));
  return (await response.json()).data;
}

function reportKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return "report_" + btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

// One representative color from each of the 16 seasons, for the attract-screen wheel.
const wheel = seasonIds.map((id) => seasonFor(id).colors[0].hex);
const wheelStyle = {
  "--wheel": "conic-gradient(" + wheel.map((hex, i) =>
    `${hex} ${(i / wheel.length) * 100}% ${((i + 1) / wheel.length) * 100}%`).join(", ") + ")",
} as CSSProperties;

export function Studio({ t, enrolled, autoConnect = false, locale, showTestReportLink }: {
  t: ReturnType<typeof messages>;
  enrolled: boolean;
  /** Local development only: connect this browser as a kiosk without a device key. */
  autoConnect?: boolean;
  locale: string;
  showTestReportLink: boolean;
}) {
  const text = seasonCopy(locale);
  const lang = locale === "en-US" ? "en" : "id";
  const [connected, setConnected] = useState(enrolled);
  const [session, setSession] = useState<Session | null>(null);
  const [step, setStep] = useState<Step>("privacy");
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [fit, setFit] = useState<Fit>("pending");
  /** The 1–10 "would you recommend Sinar Fajar" answer, once given. */
  const [nps, setNps] = useState<number>();
  const [rechecked, setRechecked] = useState(false);
  const [failure, setFailure] = useState<CaptureFailure | "error">();
  // Remounts the camera on retry after it failed to open.
  const [cameraKey, setCameraKey] = useState(0);
  const [consent, setConsent] = useState<string>();
  const [qr, setQr] = useState<{ image: string; url: string } | null>(null);
  const [recoverable, setRecoverable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const pendingReport = useRef<string | null>(null);
  const settings = useRef<HTMLDetailsElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const qrRef = useRef<HTMLImageElement>(null);
  const handoffRef = useRef<HTMLElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const cameraStation = session?.trialStation;
  useInteractionTracking(session?.credential, session?.sessionId);

  function clear() {
    request.current?.abort();
    request.current = null;
    pendingReport.current = null;
    setSession(null);
    setStep("privacy");
    setMeasured(null);
    setOutcome(null);
    setFit("pending");
    setNps(undefined);
    setRechecked(false);
    setFailure(undefined);
    setConsent(undefined);
    setQr(null);
    setRecoverable(false);
    setBusy(false);
    setError("");
  }
  // A local development kiosk connects itself once per page load, including after its device is revoked.
  const autoConnecting = useRef(false);
  useEffect(() => {
    if (connected || !autoConnect || autoConnecting.current) return;
    autoConnecting.current = true;
    void post("enroll").then(() => setConnected(true)).catch(() => {});
  }, [autoConnect, connected]);
  useEffect(() => {
    if (!connected) return;
    const ping = () => {
      void post("heartbeat", undefined, undefined, AbortSignal.timeout(5000)).catch((error: unknown) => {
        if (error instanceof Error && ["401", "403"].includes(error.message)) setConnected(false);
      });
    };
    ping();
    const timer = window.setInterval(ping, 60000);
    window.addEventListener("online", ping);
    return () => { window.clearInterval(timer); window.removeEventListener("online", ping); };
  }, [connected]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [session, step]);
  useEffect(() => {
    if (!session) return;
    let timer: ReturnType<typeof setTimeout>;
    const expire = () => {
      clear();
      void post("reset", session.credential).catch(() => {});
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(expire, Math.max(0, Math.min(Date.parse(session.expiresAt) - Date.now(), step === "result" ? 60000 : 90000)));
    };
    schedule();
    const actions = ["pointerdown", "keydown"] as const;
    for (const action of actions) window.addEventListener(action, schedule);
    return () => {
      clearTimeout(timer);
      for (const action of actions) window.removeEventListener(action, schedule);
    };
  }, [session, step]);
  useEffect(() => {
    void recoverEvents();
    const recover = () => { void recoverEvents(); };
    window.addEventListener("online", recover);
    return () => window.removeEventListener("online", recover);
  }, []);
  useEffect(() => {
    if (!session || step !== "result") return;
    const visibleToken = qr ? new URL(qr.url).pathname.split("/").at(-1) ?? "" : "";
    const stop: (() => void)[] = [];
    const observe = (element: HTMLElement | null, name: string) => {
      if (!element) return;
      let inView = false;
      let seen = false;
      let disposed = false;
      let retries = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const notify = () => {
        if (seen || !inView || document.visibilityState !== "visible") return;
        if (element instanceof HTMLImageElement && !element.naturalWidth) return;
        seen = true;
        const publish = () => {
          if (!disposed) void visibleEvent(session.credential, name, undefined, session.sessionId);
        };
        if (name !== "qr_displayed") { publish(); return; }
        void post("report/visible", session.credential, { token: visibleToken }).then(publish).catch(() => {
          seen = false;
          if (disposed || retries++ >= 2) return;
          timer = setTimeout(notify, 700);
        });
      };
      const observer = new IntersectionObserver((entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        notify();
      });
      observer.observe(element);
      element.addEventListener("load", notify);
      document.addEventListener("visibilitychange", notify);
      const reconnect = () => { retries = 0; if (name === "qr_displayed" && !disposed) notify(); };
      window.addEventListener("online", reconnect);
      stop.push(() => {
        disposed = true;
        clearTimeout(timer);
        observer.disconnect();
        element.removeEventListener("load", notify);
        document.removeEventListener("visibilitychange", notify);
        window.removeEventListener("online", reconnect);
      });
    };
    observe(resultRef.current, "color_result_viewed");
    if (qr) observe(qrRef.current, "qr_displayed");
    return () => stop.forEach((done) => done());
  }, [qr, session, step]);

  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      await action(controller.signal);
    } catch {
      if (!controller.signal.aborted) setError(t.offline);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }
  function start() {
    if (!connected) {
      if (settings.current) {
        settings.current.open = true;
        settings.current.querySelector("input")?.focus();
      }
      return;
    }
    void run(async (signal) => {
      const next = await post<Session>("sessions", undefined, undefined, signal);
      if (!signal.aborted) setSession(next);
    });
  }
  function openCamera() {
    if (!session) return;
    void run(async (signal) => {
      const data = await post<{ consentId: string }>("consent", session.credential,
        { assisted: false, camera: true, version: session.cameraNotice }, signal);
      if (signal.aborted) return;
      setConsent(data.consentId);
      setFailure(undefined);
      setStep("camera");
      void visibleEvent(session.credential, "color_analysis_started", undefined, session.sessionId);
    });
  }
  const failed = useCallback((reason?: CaptureFailure) => {
    setFailure(reason ?? "error");
    if (session) void visibleEvent(session.credential, "camera_capture_failed", undefined, session.sessionId);
  }, [session]);
  function retry() {
    if (!session) return;
    void visibleEvent(session.credential, "camera_retake", undefined, session.sessionId);
    setFailure(undefined);
    setCameraKey((key) => key + 1);
  }
  function measure(next: Omit<Measured, "shortlist">) {
    setMeasured({ ...next, shortlist: drapeShortlist(next.season.axes) });
    setFailure(undefined);
    setStep("drape");
  }
  /** Builds the confirmed season's result; the camera's own result when the comparison could not run. */
  function confirm(season: SeasonId | null, picks: DrapePick[]) {
    if (!measured) return;
    const camera = measured.season.season;
    const chosen = season && season !== camera && measured.skin
      ? seasonTrial(measured.skin, measured.trial.paletteVersion, season) : undefined;
    const confirmed = Boolean(season) && (season === camera || Boolean(chosen));
    const faceShape = measured.trial.faceShape;
    const trial = confirmed ? { ...(chosen ?? measured.trial), cameraSeason: camera, ...(faceShape ? { faceShape } : {}) } : measured.trial;
    const next = { ...measured, trial, picks, confirmed };
    setOutcome(next);
    setFit("pending");
    setStep("result");
  }
  /** Records the fit answer; a first "not really" offers one more comparison before the report. */
  function answerFit(suits: boolean) {
    if (!session || !outcome) return;
    void visibleEvent(session.credential, suits ? "color_fit_yes" : "color_fit_no", undefined, session.sessionId);
    if (!suits && !rechecked && measured?.skin && outcome.trial.season) { setFit("rejected"); return; }
    accept();
  }
  function accept() {
    setFit("accepted");
    handoff(false, outcome?.trial);
  }
  /** Compares again without the rejected season. */
  function recheck() {
    if (!measured || !outcome?.trial.season) return;
    setMeasured({ ...measured, shortlist: recheckShortlist(measured.season.axes, outcome.trial.season) });
    setRechecked(true);
    setOutcome(null);
    setFit("pending");
    setStep("drape");
  }
  function handoff(recover = false, trial = outcome?.trial) {
    if (!session || !trial) return;
    pendingReport.current ??= reportKey();
    const payload = { result: trial, style: "both", reportCredential: pendingReport.current, cameraConsentId: consent, assisted: false };
    void run(async (signal) => {
      try {
        const { reportUrl } = await post<{ reportUrl: string }>(
          recover ? "report/recover" : "report", session.credential, recover ? undefined : payload, signal,
        );
        const image = await QRCode.toDataURL(reportUrl, { width: 250, margin: 2, color: { dark: "#2a1d1f", light: "#ffffff" } });
        if (!signal.aborted) {
          setQr({ image, url: reportUrl });
          setRecoverable(false);
        }
      } catch (error) {
        if (!signal.aborted) setRecoverable(true);
        throw error;
      }
    });
  }
  function rate(score: number) {
    if (!session) return;
    setNps(score);
    void post("feedback", session.credential, { rating: score }).catch(() => {});
  }
  function reset() {
    if (!session) return;
    clear();
    void post("reset", session.credential).catch(() => {});
  }
  const unlocked = fit === "accepted" && nps !== undefined;
  const failureText = failure === "no_face" ? text.noFace
    : failure === "pose" ? text.poseFailed
    : failure === "reference" ? text.referenceFailed
    : failure === "camera_denied" || failure === "error" ? text.cameraFailed
    : failure ? text.unstable : "";

  return (
    <>
      <section className={"studio season-studio" + (session ? " step-" + step : " attract")}>
        <div className="studio-copy" tabIndex={-1} ref={heading}>
          {!session && <>
            <h1 className="attract-title"><span className="attract-free">{text.free}</span> {text.title}</h1>
            <p className="attract-fine">{text.finePrint}</p>
            <AttractBenefits labels={text.benefits} />
            <ul className="attract-perks">{text.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
            <Button className="action attract-start" data-track="attract-start" onClick={start} disabled={busy}>{text.start}</Button>
          </>}
          {session && step === "privacy" && <>
            <p className="eyebrow">{text.eyebrow}</p>
            <h1>{text.privacyTitle}</h1>
            <p className="lede">{text.notice}</p>
            <p>{text.estimate}</p>
            {cameraStation
              ? <Button className="action" data-track="camera-start" onClick={openCamera} disabled={busy}>{text.startCamera}</Button>
              : <p role="status">{text.unavailable}</p>}
          </>}
          {session && step === "camera" && <>
            <p className="eyebrow">{text.eyebrow}</p>
            <h1>{text.cameraTitle}</h1>
            <ol className="camera-tips">{text.tips.map((tip) => <li key={tip}>{tip}</li>)}</ol>
            {failure && <div className="season-failure">
              <p role="status">{failureText}</p>
              {/* A capture closes the camera, so every retry reopens it. */}
              <button className="action" data-track="camera-retry" onClick={retry}>{text.retry}</button>
            </div>}
          </>}
          {session && step === "drape" && <>
            <p className="eyebrow">{text.eyebrow}</p>
            <h1>{text.drapeTitle}</h1>
            <p className="lede">{text.drapeIntro}</p>
          </>}
          {session && step === "result" && outcome?.trial.season && <div ref={resultRef}>
            <SeasonResultCard season={outcome.trial.season} locale={locale} headingLevel={1} snapshot />
            {nps === undefined && <p className="survey-intro">{text.surveyIntro}</p>}
            {fit === "pending" ? <section className="color-fit survey" aria-label={text.fitQuestion}>
              <span className="survey-step">{text.question} 1 {text.of} 2</span>
              <p>{text.fitQuestion}</p>
              <div>
                <button className="action" disabled={busy} data-track="fit-yes" onClick={() => answerFit(true)}>{text.fitYes}</button>
                <button className="text-button" disabled={busy} data-track="fit-no" onClick={() => answerFit(false)}>{text.fitNo}</button>
              </div>
            </section> : fit === "rejected" ? <section className="color-fit survey" aria-label={text.fitRecheckIntro}>
              <span className="survey-step">{text.question} 1 {text.of} 2</span>
              <p>{text.fitRecheckIntro}</p>
              <div>
                <button className="action" data-track="fit-recheck" onClick={recheck}>{text.fitRecheck}</button>
                <button className="text-button" data-track="fit-keep" onClick={accept}>{text.fitKeep}</button>
              </div>
            </section> : nps === undefined ? <section className="color-fit survey nps" aria-label={text.npsQuestion}>
              <span className="survey-step">{text.question} 2 {text.of} 2</span>
              <p>{text.npsQuestion}</p>
              <div className="nps-scale">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((score) => (
                  <button key={score} className="nps-score" data-track={"nps-" + score} onClick={() => rate(score)}>{score}</button>
                ))}
              </div>
              <div className="nps-ends" aria-hidden><span>{text.npsLow}</span><span>{text.npsHigh}</span></div>
            </section> : <p className="color-fit" role="status">{text.npsThanks}</p>}
          </div>}
          {error && <p role="alert">{error}</p>}
        </div>

        <div className="studio-stage">
          {!session ? (
            <>
              <AttractShowcase teaser={text.teaser} locale={locale} />
              <AttractLoop copy={text} locale={locale} />
            </>
          ) : step === "privacy" ? (
            <figure className="season-wheel" style={wheelStyle} aria-hidden>
              <span>16</span>
            </figure>
          ) : step === "camera" && cameraStation ? (
            <SeasonCamera key={cameraKey} station={cameraStation} text={text} fixture={showTestReportLink} onFailure={failed}
              onResult={(trial, season, readout, skin) => measure({ trial, season, readout, skin })} />
          ) : step === "drape" && cameraStation && measured ? (
            <SeasonDrape key={rechecked ? "recheck" : "first"} station={cameraStation} shortlist={measured.shortlist} text={text}
              onDone={confirm} onFailure={() => confirm(null, [])} />
          ) : step === "result" && outcome ? (
            <div className="result-aside">
              {/* The QR code is the reward for the two questions: the report is issued after the first, shown after the second. */}
              <section className={"handoff" + (unlocked ? " handoff-open" : " handoff-locked")} tabIndex={-1} ref={handoffRef} aria-label={t.scan}>
                <p className="eyebrow">{text.reportReady}</p>
                <h2>{unlocked ? text.unlockedTitle : text.lockedTitle}</h2>
                {!unlocked ? <>
                  <div className="qr-locked" aria-hidden>
                    <svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                  </div>
                  <ul className="report-perks">{text.reportPerks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
                  <div className="unlock-progress">
                    <span className="unlock-dots" aria-hidden>
                      <i className={fit === "accepted" ? "done" : ""} /><i className={nps !== undefined ? "done" : ""} />
                    </span>
                    <p>{text.lockedHint}</p>
                  </div>
                </> : qr ? <>
                  <Image unoptimized ref={qrRef} className="qr" src={qr.image} width={250} height={250} alt={t.scan} />
                  <p className="free-note">{text.freeNote}</p>
                  <ul className="report-perks compact">{text.reportPerks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
                  <p className="handoff-staff">{text.showStaff}</p>
                  {showTestReportLink && <a className="text-button" href={qr.url} target="_blank" rel="noopener noreferrer">
                    {text.openTestReport}</a>}
                </> : recoverable ? <>
                  <button className="action" data-track="qr-recover" disabled={busy} onClick={() => handoff(true)}>{text.recover}</button>
                  <button className="text-button" data-track="qr-retry" disabled={busy} onClick={() => handoff()}>{text.retry}</button>
                </> : <p className="preparing">{text.preparing}</p>}
              </section>
              <SeasonAxesView axes={outcome.season.axes} locale={locale} />
              {!outcome.confirmed && outcome.season.confidence === "close" && <p className="season-close">
                {text.close} {outcome.season.ranked.slice(1, 3).map(({ season }) => seasonFor(season).name.en).join(", ")}
              </p>}
              <p className="estimate-note">{outcome.confirmed ? text.confirmed : text.unconfirmed}</p>
              <details className="readout">
                <summary data-track="staff-readout">{text.details}</summary>
                <pre>{JSON.stringify({
                  ...outcome.readout,
                  draping: {
                    shortlist: outcome.shortlist, picks: outcome.picks, confirmed: outcome.trial.season,
                    agreement: outcome.confirmed && outcome.trial.season ? cameraAgreement(outcome.season.season, outcome.trial.season) : null,
                  },
                  name: outcome.trial.season ? seasonFor(outcome.trial.season).name[lang] : null,
                }, null, 2)}</pre>
              </details>
            </div>
          ) : null}
        </div>
        {session && <div className="session-footer">
          <button className="text-button" data-track="session-end" onClick={reset}>{t.reset}</button>
        </div>}
      </section>
      {!session && !connected && (
        <details className="enroll" ref={settings}>
          <summary>{t.enroll}</summary>
          <form onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const key = String(new FormData(form).get("key"));
            void run(async (signal) => {
              await post("enroll", key, undefined, signal);
              if (signal.aborted) return;
              setConnected(true);
              form.reset();
              if (settings.current) settings.current.open = false;
            });
          }}>
            <label>
              {t.key}
              <input name="key" type="password" required autoComplete="off" />
            </label>
            <Button type="submit" disabled={busy}>{t.enroll}</Button>
          </form>
        </details>
      )}
    </>
  );
}

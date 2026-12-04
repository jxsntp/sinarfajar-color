"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import QRCode from "qrcode";
import Image from "next/image";
import type { messages } from "@/domains/organizations/branding";
import { visibleEvent, recoverEvents } from "@/lib/client-events";
import { Button } from "@/components/ui/button";
import { SeasonAxesView, SeasonResultCard } from "@/components/season";
import { seasonCopy } from "@/domains/sessions/season-copy";
import { seasonFor, seasonIds, type SeasonResult } from "@/domains/color-analysis/seasons";
import type { Station } from "@/domains/color-analysis/stations";
import type { CaptureFailure } from "@/domains/color-analysis/measurement";
import type { TrialResult } from "@/domains/color-analysis/result";
import { SeasonCamera, type SeasonReadout } from "./season-camera";

type Session = {
  sessionId: string;
  credential: string;
  expiresAt: string;
  variant: string;
  station: Station;
  /** The camera station for the season analysis, when this kiosk and origin allow it. */
  trialStation?: Station;
  cameraNotice: string;
};
type Step = "privacy" | "camera" | "result";
type Outcome = { trial: TrialResult; season: SeasonResult; readout: SeasonReadout };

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

export function Studio({ t, enrolled, locale, showTestReportLink }: {
  t: ReturnType<typeof messages>;
  enrolled: boolean;
  locale: string;
  showTestReportLink: boolean;
}) {
  const text = seasonCopy(locale);
  const lang = locale === "en-US" ? "en" : "id";
  const [connected, setConnected] = useState(enrolled);
  const [session, setSession] = useState<Session | null>(null);
  const [step, setStep] = useState<Step>("privacy");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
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

  function clear() {
    request.current?.abort();
    request.current = null;
    pendingReport.current = null;
    setSession(null);
    setStep("privacy");
    setOutcome(null);
    setFailure(undefined);
    setConsent(undefined);
    setQr(null);
    setRecoverable(false);
    setBusy(false);
    setError("");
  }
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
  function finish(next: Outcome) {
    setOutcome(next);
    setFailure(undefined);
    setStep("result");
    handoff(false, next.trial);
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
  function reset() {
    if (!session) return;
    clear();
    void post("reset", session.credential).catch(() => {});
  }
  const failureText = failure === "no_face" ? text.noFace
    : failure === "reference" ? text.referenceFailed
    : failure === "camera_denied" || failure === "error" ? text.cameraFailed
    : failure ? text.unstable : "";

  return (
    <>
      <section className={"studio season-studio" + (session ? " step-" + step : " attract")}>
        <div className="studio-copy" tabIndex={-1} ref={heading}>
          {!session && <>
            <p className="eyebrow">{text.eyebrow}</p>
            <h1>{text.title}</h1>
            <p className="lede">{text.intro}</p>
            <Button className="action" onClick={start} disabled={busy}>{text.start}</Button>
          </>}
          {session && step === "privacy" && <>
            <p className="eyebrow">{text.eyebrow}</p>
            <h1>{text.privacyTitle}</h1>
            <p className="lede">{text.notice}</p>
            <p>{text.estimate}</p>
            {cameraStation
              ? <Button className="action" onClick={openCamera} disabled={busy}>{text.startCamera}</Button>
              : <p role="status">{text.unavailable}</p>}
          </>}
          {session && step === "camera" && <>
            <p className="eyebrow">{text.eyebrow}</p>
            <h1>{text.cameraTitle}</h1>
            <ol className="camera-tips">{text.tips.map((tip) => <li key={tip}>{tip}</li>)}</ol>
            {failure && <div className="season-failure">
              <p role="status">{failureText}</p>
              {/* A capture closes the camera, so every retry reopens it. */}
              <button className="action" onClick={retry}>{text.retry}</button>
            </div>}
          </>}
          {session && step === "result" && outcome && <div ref={resultRef}>
            <SeasonResultCard season={outcome.season.season} locale={locale} headingLevel={1} />
          </div>}
          {session && <div className="session-footer">
            <button className="text-button" onClick={reset}>{t.reset}</button>
          </div>}
          {error && <p role="alert">{error}</p>}
        </div>

        <div className="studio-stage">
          {!session || step === "privacy" ? (
            <figure className="season-wheel" style={wheelStyle} aria-hidden>
              <span>16</span>
            </figure>
          ) : step === "camera" && cameraStation ? (
            <SeasonCamera key={cameraKey} station={cameraStation} text={text} fixture={showTestReportLink} onFailure={failed}
              onResult={(trial, season, readout) => finish({ trial, season, readout })} />
          ) : step === "result" && outcome ? (
            <div className="result-aside">
              <section className="handoff" tabIndex={-1} ref={handoffRef} aria-label={t.scan}>
                {qr ? <>
                  <Image unoptimized ref={qrRef} className="qr" src={qr.image} width={250} height={250} alt={t.scan} />
                  <p>{text.scan}</p>
                  {showTestReportLink && <a className="text-button" href={qr.url} target="_blank" rel="noopener noreferrer">
                    {text.openTestReport}</a>}
                </> : recoverable ? <>
                  <button className="action" disabled={busy} onClick={() => handoff(true)}>{text.recover}</button>
                  <button className="text-button" disabled={busy} onClick={() => handoff()}>{text.retry}</button>
                </> : <p className="preparing">{text.preparing}</p>}
              </section>
              <SeasonAxesView axes={outcome.season.axes} locale={locale} />
              {outcome.season.confidence === "close" && <p className="season-close">
                {text.close} {outcome.season.ranked.slice(1, 3).map(({ season }) => seasonFor(season).name.en).join(", ")}
              </p>}
              <p className="estimate-note">{text.estimate}</p>
              <details className="readout">
                <summary>{text.details}</summary>
                <pre>{JSON.stringify({ ...outcome.readout, name: seasonFor(outcome.season.season).name[lang] }, null, 2)}</pre>
              </details>
            </div>
          ) : null}
        </div>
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

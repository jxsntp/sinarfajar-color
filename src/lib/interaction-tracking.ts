"use client";
import { useEffect } from "react";
import { visibleEvent } from "./client-events";

const slug = /^[a-z0-9][a-z0-9-]{0,47}$/;
const repeatWindow = 1000;

/**
 * Records which interface controls customers use. Any element marked with data-track="<slug>" sends one
 * ui_interaction event per press (repeated presses within a second count once). Only the fixed slug is
 * sent — never typed text, labels or positions — and no cookie or browser storage beyond the existing
 * offline event outbox is used.
 *
 * Kiosk: pass the kiosk session credential and session id. Mobile report: pass the report token only.
 */
export function useInteractionTracking(credential: string | undefined, sessionId?: string) {
  useEffect(() => {
    if (!credential) return;
    const last = new Map<string, number>();
    const record = (event: Event) => {
      const element = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-track]") : null;
      const target = element?.dataset.track;
      if (!target || !slug.test(target)) return;
      if (element instanceof HTMLButtonElement && element.disabled) return;
      const now = Date.now();
      if (now - (last.get(target) ?? 0) < repeatWindow) return;
      last.set(target, now);
      void visibleEvent(credential, "ui_interaction", { target }, sessionId).catch(() => {});
    };
    document.addEventListener("click", record, true);
    return () => document.removeEventListener("click", record, true);
  }, [credential, sessionId]);
}

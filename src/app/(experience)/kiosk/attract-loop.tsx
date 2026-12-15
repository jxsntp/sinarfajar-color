"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { seasonFor, seasonIds } from "@/domains/color-analysis/seasons";
import { AttractBenefits } from "./attract-benefits";

const idleMs = 45000;
const sceneMs = 7000;
const scenes = ["season", "benefits", "offer"] as const;
// Same walk as the hero: every season, changing family on each step.
const order = seasonIds.map((_, i) => seasonIds[(i * 5) % seasonIds.length]);

type Copy = { free: string; title: string; finePrint: string; benefits: readonly string[]; idleQuestion: string; idleTap: string };

/**
 * The TV's idle loop. After 45 seconds with nobody touching the kiosk it fills the screen with
 * large, slowly changing scenes that read from a distance: a season and its colors, the three
 * benefits, and the free offer. Any touch or key returns to the start screen without starting a
 * session. With reduced motion it shows the offer scene and does not cycle.
 */
export function AttractLoop({ copy, locale }: { copy: Copy; locale: string }) {
  const [idle, setIdle] = useState(false);
  const [tick, setTick] = useState(0);
  // Read once; the loop renders nothing until idle, so server and client markup still match.
  const [still] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    let timer = setTimeout(() => setIdle(true), idleMs);
    const wake = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), idleMs);
    };
    const events = ["pointerdown", "keydown", "touchstart", "wheel"] as const;
    events.forEach((name) => window.addEventListener(name, wake, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, wake));
    };
  }, []);
  useEffect(() => {
    if (!idle || still) return;
    const timer = setInterval(() => setTick((current) => current + 1), sceneMs);
    return () => clearInterval(timer);
  }, [idle, still]);
  if (!idle) return null;
  const scene = still ? "offer" : scenes[tick % scenes.length];
  const season = seasonFor(order[Math.floor(tick / scenes.length) % order.length]);
  const style = {
    "--drape-a": season.colors[0].hex,
    "--drape-b": season.colors[1].hex,
    "--drape-c": season.colors[2].hex,
  } as CSSProperties;
  return (
    <div
      className={"attract-loop scene-" + scene}
      style={style}
      data-testid="attract-loop"
      onPointerDown={(event) => {
        // Waking the screen should not also press whatever is under the finger.
        event.preventDefault();
        event.stopPropagation();
        setIdle(false);
        setTick(0);
      }}
    >
      <div key={tick} className="attract-loop-scene">
        {scene === "season" && <>
          <p className="attract-loop-question">{copy.idleQuestion}</p>
          <p className="attract-loop-season">{season.name.en}</p>
          {locale !== "en-US" && <p className="attract-loop-local">{season.name.id}</p>}
          <ul className="attract-loop-swatches" aria-hidden>
            {season.colors.slice(0, 8).map(({ hex }) => <li key={hex} style={{ backgroundColor: hex }} />)}
          </ul>
        </>}
        {scene === "benefits" && <AttractBenefits labels={copy.benefits} />}
        {scene === "offer" && <>
          <p className="attract-loop-offer"><span className="attract-free">{copy.free}</span> {copy.title}</p>
          <p className="attract-loop-fine">{copy.finePrint}</p>
        </>}
      </div>
      <p className="attract-loop-tap">{copy.idleTap}</p>
    </div>
  );
}

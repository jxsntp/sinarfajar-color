"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Station } from "@/domains/color-analysis/stations";
import { seasonFor, type SeasonId } from "@/domains/color-analysis/seasons";
import { drapeRounds, nextDrape, type DrapePick, type DrapeShortlist } from "@/domains/color-analysis/season-draping";
import type { SeasonText } from "@/domains/sessions/season-copy";
import { CameraVideo, useCamera } from "./camera-runtime";

/**
 * Shows the customer's live face twice, each framed by one shortlisted season's colors, and asks which
 * side looks better. Three comparisons: warm against cool, then the nearest seasons of that temperature.
 * Nothing is captured or measured here; the customer judges by eye.
 */
export function SeasonDrape({ station, shortlist, text, onDone, onFailure }: {
  station: Station;
  shortlist: DrapeShortlist;
  text: SeasonText;
  onDone: (season: SeasonId, picks: DrapePick[]) => void;
  /** The camera could not reopen, so the comparison cannot run. */
  onFailure: () => void;
}) {
  const { stream, open, stop } = useCamera();
  const [picks, setPicks] = useState<DrapePick[]>([]);
  const failed = useRef(onFailure);
  useEffect(() => { failed.current = onFailure; }, [onFailure]);
  useEffect(() => {
    void open(station.camera).catch(() => failed.current());
  }, [open, station.camera]);
  const next = nextDrape(shortlist, picks);
  if ("season" in next) return null;

  function choose(pick: DrapePick) {
    const all = [...picks, pick];
    const after = nextDrape(shortlist, all);
    if ("season" in after) {
      stop();
      onDone(after.season, all);
    } else setPicks(all);
  }
  return (
    <section className="season-drape" aria-label={text.drapeTitle}>
      <p className="drape-round">{text.drapeRound} {next.round} {text.drapeOf} {drapeRounds}</p>
      <div className="drape-pair">
        {next.pair.map((id, i) => {
          const { colors } = seasonFor(id);
          const style = {
            "--drape-a": colors[0].hex, "--drape-b": colors[1].hex, "--drape-c": colors[2].hex,
          } as CSSProperties;
          const label = text.drapeOption + " " + "AB"[i];
          return (
            <figure key={id} className="drape-panel" style={style} data-season={id}>
              <div className="drape-mirror">
                {stream && <CameraVideo stream={stream} />}
                <span className="drape-collar" aria-hidden />
              </div>
              <ul className="drape-chips" aria-hidden>
                {colors.slice(0, 6).map(({ hex }) => <li key={hex} style={{ "--swatch": hex } as CSSProperties} />)}
              </ul>
              <button className="action" data-track={"drape-option-" + (i ? "b" : "a")} onClick={() => choose(id)}>{label}</button>
            </figure>
          );
        })}
      </div>
      <button className="text-button drape-same" data-track="drape-same" onClick={() => choose(null)}>{text.drapeSame}</button>
    </section>
  );
}

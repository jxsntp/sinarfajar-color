"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { seasonFor, seasonIds } from "@/domains/color-analysis/seasons";

// Stepping by 5 through the 16 seasons visits every one and changes family on each step.
const order = seasonIds.map((_, i) => seasonIds[(i * 5) % seasonIds.length]);
const holdMs = 3200;

/**
 * The attract screen's mirror: a draped silhouette that cycles through the 16 seasons and asks
 * the passer-by which one they are. The drape colors are registered custom properties, so the
 * backdrop, collar and glow blend from one season to the next. Decorative; the heading carries
 * the meaning. With reduced motion it shows one season and does not cycle.
 */
export function AttractShowcase({ teaser, locale }: { teaser: string; locale: string }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % order.length), holdMs);
    return () => clearInterval(timer);
  }, []);
  const season = seasonFor(order[index]);
  const [a, b, c] = season.colors;
  const style = { "--drape-a": a.hex, "--drape-b": b.hex, "--drape-c": c.hex } as CSSProperties;
  return (
    <figure className="attract-showcase" aria-hidden style={style}>
      <div className="attract-mirror">
        {/* A soft, faceless-but-friendly person: shoulder-length hair, a gentle smile and gold studs. */}
        <svg className="attract-figure" viewBox="0 0 200 250" preserveAspectRatio="xMidYMax meet">
          <path className="hair" d="M100 50C62 50 50 80 52 112c1 20-1 36-6 50 14 6 28 6 38 0h32c10 6 24 6 38 0-5-14-7-30-6-50 2-32-10-62-48-62Z" />
          <path className="skin" d="M30 250c4-40 30-56 54-62l2-36h28l2 36c24 6 50 22 54 62Z" />
          <ellipse className="skin" cx="100" cy="110" rx="33" ry="41" />
          <path className="hair" d="M66 104c0-28 15-44 36-44 22 0 34 15 34 37-14-13-33-17-50-11-9 4-15 10-20 18Z" />
          <circle className="cheek" cx="80" cy="122" r="7" />
          <circle className="cheek" cx="120" cy="122" r="7" />
          <path className="feature" d="M82 109q6-5 12 0M106 109q6-5 12 0M92 128q8 6 16 0" />
          <circle className="stud" cx="67" cy="122" r="3.4" />
          <circle className="stud" cx="133" cy="122" r="3.4" />
        </svg>
        <span className="drape-collar attract-collar" />
        <span className="attract-glint" />
      </div>
      <figcaption key={index} className="attract-caption">
        <span className="attract-teaser">{teaser}</span>
        <span className="attract-season">{season.name.en}?</span>
        {locale !== "en-US" && <span className="attract-local">{season.name.id}</span>}
        <span className="attract-chips">
          {season.colors.slice(0, 7).map(({ hex }) => <i key={hex} style={{ "--swatch": hex } as CSSProperties} />)}
        </span>
      </figcaption>
    </figure>
  );
}

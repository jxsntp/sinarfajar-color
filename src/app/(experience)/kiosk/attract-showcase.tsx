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
        <svg className="attract-figure" viewBox="0 0 200 250" preserveAspectRatio="xMidYMax meet">
          <ellipse cx="100" cy="112" rx="38" ry="47" />
          <path d="M84 150 Q84 172 78 184 L122 184 Q116 172 116 150 Z" />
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

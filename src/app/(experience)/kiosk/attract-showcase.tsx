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
        {/* A profile silhouette with flowing hair, lit from the front by the season's color, and a twinkling earring. */}
        <svg className="attract-figure" viewBox="0 0 200 250" preserveAspectRatio="xMidYMax meet">
          <defs>
            <linearGradient id="attract-body" x1="0" y1="0" x2="1" y2="0.35">
              <stop offset="0" stopColor="var(--skin-shade)" />
              <stop offset="0.6" stopColor="var(--skin)" />
              <stop offset="1" stopColor="var(--skin-lit)" />
            </linearGradient>
            <linearGradient id="attract-hair" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--hair-deep)" />
              <stop offset="1" stopColor="var(--hair)" />
            </linearGradient>
          </defs>
          <circle className="silhouette-bun" fill="url(#attract-hair)" cx="86" cy="62" r="18" />
          <path className="silhouette" fill="url(#attract-body)" d="M118 205C118 194 118 184 120 175C126 174 131 172 133 169C136 167 140 166 141 163C142 160 140 158 138 157C140 156 142 154 142 152C142 150 140 149 140 149C142 148 143 146 142 145C141 142 140 141 141 140C144 139 148 138 148 135C147 131 142 126 139 120C138 117 139 115 139 113C140 104 136 94 128 86C121 72 104 64 90 70C78 76 74 92 76 108C78 124 84 138 90 150C96 160 98 172 97 186C96 194 96 200 95 205Z" />
          <path className="silhouette-hair" fill="url(#attract-hair)" d="M131 91C124 96 112 100 106 112C102 120 102 130 104 138C100 146 96 150 92 152C86 140 78 124 76 108C74 92 78 76 90 70C104 64 121 72 131 91Z" />
          <path className="silhouette-strand" d="M112 104C104 112 101 124 103 134" />
          <path className="silhouette-rim" d="M131 91C137 98 140 106 139 113C139 115 138 117 139 120C142 126 147 131 148 135C148 138 144 139 141 140C140 141 141 142 142 145C143 146 142 148 140 149C140 149 142 150 142 152C142 154 140 156 138 157C140 158 142 160 141 163C140 166 136 167 133 169" />
          <path className="silhouette-chain" d="M106 150v8" />
          <circle className="silhouette-earring" cx="106" cy="161" r="3" />
          <path className="silhouette-sparkle" d="M106 147c.6 3.4 1.8 4.6 5.2 5.2c-3.4.6-4.6 1.8-5.2 5.2c-.6-3.4-1.8-4.6-5.2-5.2c3.4-.6 4.6-1.8 5.2-5.2z" />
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

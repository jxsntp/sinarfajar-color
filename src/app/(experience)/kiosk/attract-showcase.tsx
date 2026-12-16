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
        {/* A profile facing right, long straight black hair tucked behind the ear, lit from the front by the season's color, and a twinkling earring. */}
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
          <path className="silhouette" fill="url(#attract-body)" d="M36 250C42 230 62 214 84 206C88 190 88 174 84 156C76 130 70 104 76 82C84 60 104 48 120 56C130 62 136 74 138 90C139 98 138 104 140 108C144 114 150 120 152 126C152 129 149 131 146 132C147 135 148 137 147 139C146 141 144 142 144 143C146 145 146 147 145 149C143 151 141 152 141 154C143 157 144 162 141 166C137 169 131 168 126 167C124 178 125 194 128 206C142 216 154 232 160 250Z" />
          {/* Long straight hair, tucked behind the ear and falling over the back of the shoulder. */}
          <path className="silhouette-hair" fill="url(#attract-hair)" d="M131 68C126 54 114 45 98 43C80 42 64 52 58 70C52 90 52 120 51 150C50 182 48 214 44 250L102 250C99 228 97 206 96 186C95 166 96 146 100 132C104 127 110 123 113 113C115 104 115 96 117 90C121 82 125 74 131 68Z" />
          <path className="silhouette-sheen" d="M76 54C92 46 110 47 122 56" />
          <path className="silhouette-sheen" d="M64 84C60 122 59 170 56 214" />
          <path className="silhouette silhouette-ear" fill="url(#attract-body)" d="M102 100C109 95 116 101 115 111C114 120 109 127 103 125C100 117 99 108 102 100Z" />
          <path className="silhouette-strand" d="M120 82C116 98 116 120 119 144" />
          <path className="silhouette-strand" d="M98 130C95 156 96 186 98 214" />
          <path className="silhouette-rim" d="M138 90C139 98 138 104 140 108C144 114 150 120 152 126C152 129 149 131 146 132C147 135 148 137 147 139C146 141 144 142 144 143C146 145 146 147 145 149C143 151 141 152 141 154C143 157 144 162 141 166" />
          {/* A defined jawline from the chin to below the ear. */}
          <path className="silhouette-jaw" d="M136 166C126 162 116 154 108 143" />
          <path className="silhouette-chain" d="M104 124v8" />
          <circle className="silhouette-earring" cx="104" cy="135" r="3" />
          <path className="silhouette-sparkle" d="M104 121c.6 3.4 1.8 4.6 5.2 5.2c-3.4.6-4.6 1.8-5.2 5.2c-.6-3.4-1.8-4.6-5.2-5.2c3.4-.6 4.6-1.8 5.2-5.2z" />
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

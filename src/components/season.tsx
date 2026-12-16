import type { CSSProperties } from "react";
import type { FaceShape } from "@/domains/color-analysis/face-shape";
import { avoidColors, familyNames, metalOrder, prototype, seasonFor, type Metal, type SeasonAxes, type SeasonColor, type SeasonId } from "@/domains/color-analysis/seasons";
import { seasonCopy } from "@/domains/sessions/season-copy";

const metalSwatch: Record<Metal, string> = { yellow: "#D6B04C", rose: "#D9A08B", white: "#D8DBDF" };
const lang = (locale: string) => locale === "en-US" ? "en" : "id";

function Colors({ colors, locale, small = false }: { colors: SeasonColor[]; locale: string; small?: boolean }) {
  return (
    <ul className={"season-colors" + (small ? " small" : "")}>
      {colors.map(({ hex, name }) => (
        <li key={hex + name.en}>
          <span aria-hidden style={{ "--swatch": hex } as CSSProperties} />
          {name[lang(locale)]}
        </li>
      ))}
    </ul>
  );
}

/** The season result. `snapshot` is the kiosk's summary: the full report, with colors to avoid, is on the phone. */
export function SeasonResultCard({ season: id, locale, headingLevel = 2, snapshot = false, eyebrow = true, header = true }: {
  season: SeasonId; locale: string; headingLevel?: 1 | 2; snapshot?: boolean; eyebrow?: boolean;
  /** False inside the phone's "full palette" section, where the summary above already names the season. */
  header?: boolean;
}) {
  const season = seasonFor(id);
  const text = seasonCopy(locale);
  const l = lang(locale);
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className="season-card">
      {header && eyebrow && <p className="eyebrow">{text.resultEyebrow} · {familyNames[season.family][l]}</p>}
      {header && <>
        <Heading className="season-name">{season.name.en}</Heading>
        {l === "id" && <p className="season-local">{season.name.id}</p>}
        <p className="season-description">{season.description[l]}</p>
      </>}
      <section aria-label={text.palette}>
        <h3>{text.palette}</h3>
        <Colors colors={season.colors} locale={locale} />
      </section>
      <div className="season-extras">
        <section>
          <h3>{text.metal}</h3>
          <ol className="season-metals">
            {metalOrder(id).map((metal, rank) => (
              <li key={metal} className={rank === 0 ? "best" : undefined}>
                <span aria-hidden style={{ "--swatch": metalSwatch[metal] } as CSSProperties} />
                <strong>{text.metals[metal]}</strong>
                <small>{text.metalRanks[rank]}</small>
              </li>
            ))}
          </ol>
        </section>
        {!snapshot && <section>
          <h3>{text.avoid}</h3>
          <Colors colors={avoidColors(id)} locale={locale} small />
        </section>}
      </div>
      {snapshot && <p className="season-snapshot">{text.snapshot}</p>}
    </div>
  );
}

/** The season's undertone, depth and contrast as plain-word levels with what each means. */
function faceRows(id: SeasonId, locale: string): [string, readonly string[]][] {
  const p = seasonCopy(locale).profile;
  const axes = prototype(id);
  const level = (value: number, high: "light" | "clear", low: "deep" | "soft", middle: "medium" | "balanced") =>
    value > 0.3 ? p[high] : value < -0.3 ? p[low] : p[middle];
  return [
    [p.undertone, axes.temperature >= 0 ? p.warm : p.cool],
    [p.depth, level(axes.depth, "light", "deep", "medium")],
    [p.clarity, level(axes.clarity, "clear", "soft", "balanced")],
  ];
}
/** The short conclusion: "Hangat · Terang · Jernih · Wajah oval". */
export function faceTraits(id: SeasonId, shape: FaceShape | undefined, locale: string): string[] {
  const text = seasonCopy(locale);
  const traits = faceRows(id, locale).map(([, [value]]) => value);
  if (shape) {
    const name = text.faceTrait.replace("{shape}", text.faceShapes[shape]);
    traits.push(name[0].toUpperCase() + name.slice(1));
  }
  return traits;
}

/** The season's three axes and the estimated face shape, said in plain words. */
export function FaceProfile({ season: id, shape, locale, heading = true }: { season: SeasonId; shape?: FaceShape; locale: string; heading?: boolean }) {
  const text = seasonCopy(locale);
  const p = text.profile;
  const rows = faceRows(id, locale);
  return (
    <section className="face-profile" aria-label={text.profileTitle}>
      {heading && <h2>{text.profileTitle}</h2>}
      <dl>
        {rows.map(([label, [value, detail]]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd><strong>{value}</strong> {detail}</dd>
          </div>
        ))}
        {shape && <div data-face-shape={shape}>
          <dt>{p.shape}</dt>
          <dd><strong>{text.faceShapes[shape][0].toUpperCase() + text.faceShapes[shape].slice(1)}</strong> {p.shapes[shape]}
            <small>{p.estimate}</small></dd>
        </div>}
      </dl>
    </section>
  );
}

/** Where the face sits on each axis, as a labeled marker on a short scale. */
export function SeasonAxesView({ axes, locale }: { axes: SeasonAxes; locale: string }) {
  const text = seasonCopy(locale);
  return (
    <dl className="season-axes">
      {(["temperature", "depth", "clarity"] as const).map((axis) => {
        const value = axes[axis];
        const level = text.levels[axis][value < -0.35 ? 0 : value > 0.35 ? 2 : 1];
        return (
          <div key={axis}>
            <dt>{text.axes[axis]}</dt>
            <dd>
              <span className="axis-track" aria-hidden>
                <i style={{ left: ((value + 1.5) / 3) * 100 + "%" }} />
              </span>
              {level}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** The organization's logo: its mark alone when it has one, otherwise its name in serif capitals with an optional script tagline. */
export function Wordmark({ name, tagline, mark }: { name: string; tagline?: string; mark?: string }) {
  const label = tagline ? name + " " + tagline : name;
  // eslint-disable-next-line @next/next/no-img-element -- a small local logo; no optimization needed
  if (mark) return <img className="brand-mark" src={mark} alt={label} />;
  return (
    <span className="wordmark" aria-label={label} role="img">
      <span className="wordmark-name">{name}</span>
      {tagline && <span className="wordmark-script">{tagline}</span>}
    </span>
  );
}

/** The phone report's opening: the season, the face in a few words, the best colors and the best gold. */
export function SeasonSummary({ season: id, shape, gold, locale }: { season: SeasonId; shape?: FaceShape; gold?: string; locale: string }) {
  const season = seasonFor(id);
  const text = seasonCopy(locale);
  const l = locale === "en-US" ? "en" : "id";
  return (
    <section className="report-summary" aria-label={season.name[l]}>
      <h1 className="season-name">{season.name.en}</h1>
      {l === "id" && <p className="season-local">{season.name.id}</p>}
      <ul className="summary-traits" aria-label={text.profileTitle}>
        {faceTraits(id, shape, locale).map((trait) => <li key={trait}>{trait}</li>)}
      </ul>
      <p className="season-description">{season.description[l]}</p>
      <h2 className="summary-label">{text.summaryColors}</h2>
      {/* Every palette color, without words; the names are in the full palette section. */}
      <ul className="summary-colors">
        {season.colors.map((color) => (
          <li key={color.hex} style={{ background: color.hex }} title={color.name[l]} aria-label={color.name[l]} />
        ))}
      </ul>
      {gold && <p className="summary-gold"><span>{text.bestGold}</span> {gold}</p>}
    </section>
  );
}

/** The face-shape conclusion for jewelry: the shape and what suits it. Only earrings and necklaces use it. */
export function FaceFitNote({ shape, locale }: { shape?: FaceShape; locale: string }) {
  if (!shape) return null;
  const text = seasonCopy(locale);
  const name = text.faceTrait.replace("{shape}", text.faceShapes[shape]);
  const tip = text.profile.shapes[shape].split(/(?<=\.)\s+/).slice(1).join(" ");
  return (
    <p className="face-fit-note">
      <strong>{name[0].toUpperCase() + name.slice(1)}</strong> {tip} <small>{text.profile.estimate}</small>
    </p>
  );
}

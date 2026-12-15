import type { CSSProperties } from "react";
import { avoidColors, familyNames, metalOrder, seasonFor, type Metal, type SeasonAxes, type SeasonColor, type SeasonId } from "@/domains/color-analysis/seasons";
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
export function SeasonResultCard({ season: id, locale, headingLevel = 2, snapshot = false }: {
  season: SeasonId; locale: string; headingLevel?: 1 | 2; snapshot?: boolean;
}) {
  const season = seasonFor(id);
  const text = seasonCopy(locale);
  const l = lang(locale);
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className="season-card">
      <p className="eyebrow">{text.resultEyebrow} · {familyNames[season.family][l]}</p>
      <Heading className="season-name">{season.name.en}</Heading>
      {l === "id" && <p className="season-local">{season.name.id}</p>}
      <p className="season-description">{season.description[l]}</p>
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

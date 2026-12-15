import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { mobileSession } from "@/domains/sessions/report";
import { brandFor, instagramFor, markFor, messages } from "@/domains/organizations/branding";
import { experience, isTone } from "@/domains/sessions/palette";
import { Gold, NamedPalette, Swatches } from "@/components/palette";
import { readPalette, readTrial } from "@/domains/color-analysis/result";
import { colorStyles, styleLabels, toneLabels, tones } from "@/domains/color-analysis/swatches";
import { ReportOpen } from "./report-open";
import { PrivacyControls } from "./privacy-controls";
import { ReportTools } from "./report-tools";
import { ReportFit } from "./report-fit";
import Link from "next/link";
import { SeasonResultCard } from "@/components/season";
import { seasonFor } from "@/domains/color-analysis/seasons";
import { seasonCopy } from "@/domains/sessions/season-copy";
import { goldName } from "@/domains/sessions/mobile-copy";

export default async function Report({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const scope = await mobileSession(token);
  const [brand, analysis] = await Promise.all([
    brandFor(scope.organizationId),
    db.colorAnalysis.findUniqueOrThrow({
      where: {
        organizationId_sessionId: {
          organizationId: scope.organizationId,
          sessionId: scope.id,
        },
      },
    }),
  ]);
  const t = messages(brand.locale);
  const copy = experience(brand.locale);
  const tone = isTone(analysis.profile) ? analysis.profile : "uncertain";
  const swatches = readPalette(analysis.paletteSnapshot);
  const trial = readTrial(analysis.paletteSnapshot);
  const lang = brand.locale === "en-US" ? "en" : "id";
  const groups = tones.filter((group) => analysis.toneGroups.includes(group));
  const heading = trial ? copy.trialPalette : groups.length
    ? (analysis.uncertain ? copy.mixed : analysis.source === "AUTOMATIC" ? copy.automatic : copy.own)
      + " · " + groups.map((group) => toneLabels[group][lang]).join(" / ")
    : tone === "uncertain" ? t.uncertain : copy.own + " · " + t[tone];
  const style = colorStyles.find((item) => item === analysis.colorStyle && item !== "both");
  const season = trial?.season ? seasonFor(trial.season) : null;
  return (
    <div className="mobile-report">
      {season ? <>
        <SeasonResultCard season={season.id} locale={brand.locale} headingLevel={1} />
        {/* A season confirmed by draping records the camera's agreement. */}
        <p className="estimate-note">{analysis.engineCheck ? seasonCopy(brand.locale).confirmed : seasonCopy(brand.locale).unconfirmed}</p>
        {trial?.face && <p className="estimate-note" data-face-shape={trial.face.shape}>
          {seasonCopy(brand.locale).faceNote.replace("{shape}", seasonCopy(brand.locale).faceShapes[trial.face.shape])}
        </p>}
        <ReportFit token={token} locale={brand.locale} />
      </> : <>
        <h1>{t.result}</h1>
        <h2>{style ? heading + " · " + styleLabels[style][lang] : heading}</h2>
        {swatches.length ? <NamedPalette swatches={swatches} locale={brand.locale} />
          : <Swatches tone={tone} colors={analysis.palette} locale={brand.locale} />}
        <p>{trial ? copy.trialExplanation : tone === "uncertain" && !groups.length && !analysis.paletteVersion ? copy.unsure : copy.guidance}</p>
        {/* The camera trial's metal, or the one chosen in the comparison's gold-against-silver step. */}
        <Gold locale={brand.locale} suggested={trial?.gold ?? (analysis.metal === "yellow" || analysis.metal === "white" ? analysis.metal : undefined)} />
      </>}
      <Link
        className="action mobile-action"
        data-track="report-discover"
        prefetch={false}
        href={"/results/" + token + "/discover"}
      >
        {copy.discover}
      </Link>
      <p className="privacy-note">{copy.private}</p>
      <ReportTools
        token={token}
        locale={brand.locale}
        tone={tone}
        colors={season ? season.colors.map(({ hex }) => hex) : analysis.palette}
        paletteLabel={season ? season.name.en : swatches.length ? heading : undefined}
        swatchNames={season ? season.colors.map(({ name }) => name[lang])
          : swatches.length ? swatches.map((swatch) => swatch.label[lang]) : undefined}
        brand={brand.name}
        seasonLine={season?.description[lang]}
        gold={goldName(trial?.gold ?? (analysis.metal === "yellow" || analysis.metal === "white" ? analysis.metal : season?.metal), brand.locale) || undefined}
        logo={markFor(brand.slug)}
        instagram={instagramFor(brand.slug)}
        social={env().PUBLIC_SOCIAL_URL}
      />
      <PrivacyControls token={token} locale={brand.locale} />
      <ReportOpen token={token} />
    </div>
  );
}

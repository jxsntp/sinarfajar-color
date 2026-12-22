import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { mobileSession } from "@/domains/sessions/report";
import { brandFor, instagramFor, markFor, messages } from "@/domains/organizations/branding";
import { experience, isTone } from "@/domains/sessions/palette";
import { Gold, NamedPalette, Swatches } from "@/components/palette";
import { readPalette, readTrial } from "@/domains/color-analysis/result";
import { colorStyles, styleLabels, toneLabels, tones } from "@/domains/color-analysis/swatches";
import { OpenSection, ReportOpen } from "./report-open";
import { RegistrationGate } from "./registration-gate";
import { isRegistered } from "@/domains/sessions/registration";
import { PrivacyControls } from "./privacy-controls";
import { ReportPreferences, ReportTools } from "./report-tools";
import { FaceProfile, SeasonResultCard, SeasonSummary, faceTraits } from "@/components/season";
import { photoUrl } from "@/domains/catalog/photo";
import { readResult } from "@/domains/recommendations/discovery";
import { availablePalette, storedPalette } from "@/domains/recommendations/palette-evidence";
import { colorStyles as styleOptions, paletteSnapshot, paletteVersion } from "@/domains/color-analysis/swatches";
import { DiscoveryForm } from "./discover/discovery-form";
import { seasonFor } from "@/domains/color-analysis/seasons";
import { seasonCopy } from "@/domains/sessions/season-copy";
import { goldName } from "@/domains/sessions/mobile-copy";
import { JewelryPicks } from "./discover/jewelry-picks";

export default async function Report({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const scope = await mobileSession(token);
  // Before sign-up only five palette colors are sent, never the season, gold or face; the scan still counts as opened.
  if (!(await isRegistered(scope))) {
    const [brand, saved] = await Promise.all([
      brandFor(scope.organizationId),
      db.colorAnalysis.findUnique({
        where: { organizationId_sessionId: { organizationId: scope.organizationId, sessionId: scope.id } },
        select: { paletteSnapshot: true },
      }),
    ]);
    const result = readTrial(saved?.paletteSnapshot);
    const waiting = result?.season;
    return (
      <div className="mobile-report">
        <RegistrationGate token={token} locale={brand.locale} picks={!!result}
          teaser={waiting ? seasonFor(waiting).colors.slice(0, 5).map(({ hex }) => hex) : undefined} />
        <p className="privacy-note">{experience(brand.locale).private}</p>
        <ReportOpen token={token} />
      </div>
    );
  }
  const [brand, analysis, run] = await Promise.all([
    brandFor(scope.organizationId),
    db.colorAnalysis.findUniqueOrThrow({
      where: {
        organizationId_sessionId: {
          organizationId: scope.organizationId,
          sessionId: scope.id,
        },
      },
    }),
    db.recommendationRun.findFirst({
      where: { organizationId: scope.organizationId, sessionId: scope.id, status: "COMPLETE" },
      orderBy: { createdAt: "desc" },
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
  // Jewelry sits on the report. Showing a saved result is a read; only the customer's tap (sign-up, or the button) runs one.
  const version = analysis.paletteVersion ?? paletteVersion;
  const shades = paletteSnapshot(availablePalette(version, styleOptions.find((item) => item === analysis.colorStyle)));
  const canReuse = !trial || storedPalette(run?.colorContext)?.categoryCoverage;
  const picks = run && canReuse ? await readResult(token, run.id) : null;
  const sc = seasonCopy(brand.locale);
  const gold = goldName(trial?.gold ?? (analysis.metal === "yellow" || analysis.metal === "white" ? analysis.metal : season?.metal), brand.locale) || undefined;
  const traits = season ? faceTraits(season.id, trial?.face?.shape, brand.locale) : undefined;
  const tools = (
    <ReportTools
      token={token}
      locale={brand.locale}
      tone={tone}
      colors={season ? season.colors.map(({ hex }) => hex) : analysis.palette}
      paletteLabel={season ? season.name.en : swatches.length ? heading : undefined}
      swatchNames={season ? season.colors.map(({ name }) => name[lang])
        : swatches.length ? swatches.map((swatch) => swatch.label[lang]) : undefined}
      brand={brand.name}
      seasonLine={season?.name.id && lang === "id" ? season.name.id : season?.description[lang]}
      gold={gold}
      traits={traits}
      shareText={season && traits ? sc.shareText.replace("{season}", season.name.en)
        .replace("{traits}", traits.join(", ")).replace("{gold}", gold ?? "-") : undefined}
      logo={markFor(brand.slug)}
      instagram={instagramFor(brand.slug)}
    />
  );
  const jewelry = trial ? (
    <JewelryPicks token={token} locale={brand.locale} photoBase={photoUrl("")} initial={picks?.status === "complete" ? picks : null} />
  ) : (
    <DiscoveryForm
      token={token}
      locale={brand.locale}
      photoBase={photoUrl("")}
      shades={shades}
      swatchVersion={shades.length ? version : null}
      initial={picks}
    />
  );
  return (
    <div className="mobile-report">
      {season ? <>
        {/* The result, then every piece picked for it. Everything else waits in small closed sections below. */}
        <SeasonSummary season={season.id} shape={trial?.face?.shape} gold={gold} locale={brand.locale} />
        {jewelry}
        <div className="report-sections">
          {tools}
          <details id="warna" className="report-section">
            <summary data-track="report-section-colors">{sc.sectionColors}</summary>
            <SeasonResultCard season={season.id} locale={brand.locale} header={false} />
          </details>
          <details id="wajah" className="report-section">
            <summary data-track="report-section-face">{sc.sectionFace}</summary>
            <FaceProfile season={season.id} shape={trial?.face?.shape} locale={brand.locale} heading={false} />
          </details>
        </div>
      </> : <>
        <h1>{t.result}</h1>
        <h2>{style ? heading + " · " + styleLabels[style][lang] : heading}</h2>
        {swatches.length ? <NamedPalette swatches={swatches} locale={brand.locale} />
          : <Swatches tone={tone} colors={analysis.palette} locale={brand.locale} />}
        <p>{trial ? copy.trialExplanation : tone === "uncertain" && !groups.length && !analysis.paletteVersion ? copy.unsure : copy.guidance}</p>
        {/* The camera trial's metal, or the one chosen in the comparison's gold-against-silver step. */}
        <Gold locale={brand.locale} suggested={trial?.gold ?? (analysis.metal === "yellow" || analysis.metal === "white" ? analysis.metal : undefined)} />
        {tools}
        {trial ? jewelry : <details id="perhiasan" className="report-section">
          <summary>{sc.sectionJewelry}</summary>
          {jewelry}
        </details>}
      </>}
      <PrivacyControls token={token} locale={brand.locale}>
        <p>{copy.private}</p>
        <ReportPreferences token={token} locale={brand.locale} social={env().PUBLIC_SOCIAL_URL} />
      </PrivacyControls>
      {/* A season confirmed by draping records the camera's agreement. */}
      {season && <p className="estimate-note">{analysis.engineCheck ? sc.confirmed : sc.unconfirmed}</p>}
      <ReportOpen token={token} />
      <OpenSection />
    </div>
  );
}

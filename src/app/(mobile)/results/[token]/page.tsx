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
import { ReportFit } from "./report-fit";
import { FaceFitNote, FaceProfile, SeasonResultCard, SeasonSummary, faceTraits } from "@/components/season";
import { photoUrl } from "@/domains/catalog/photo";
import { readResult } from "@/domains/recommendations/discovery";
import { availablePalette, storedPalette } from "@/domains/recommendations/palette-evidence";
import { colorStyles as styleOptions, paletteSnapshot, paletteVersion } from "@/domains/color-analysis/swatches";
import { DiscoveryForm } from "./discover/discovery-form";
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
  // Nothing of the result is sent until the customer signs up; the scan itself still counts as opened.
  if (!(await isRegistered(scope))) {
    const brand = await brandFor(scope.organizationId);
    return (
      <div className="mobile-report">
        <RegistrationGate token={token} locale={brand.locale} />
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
  // Jewelry sits on the report. Showing a saved result is a read; only the customer's button runs the recommendation.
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
  const jewelry = (
    <DiscoveryForm
      token={token}
      locale={brand.locale}
      photoBase={photoUrl("")}
      shades={shades}
      swatchVersion={shades.length ? version : null}
      trial={!!trial}
      initial={picks}
      embedded
    />
  );
  return (
    <div className="mobile-report">
      {season ? <>
        {/* The conclusion first; the details wait in closed sections below. */}
        <SeasonSummary season={season.id} shape={trial?.face?.shape} gold={gold} locale={brand.locale} />
        {/* A season confirmed by draping records the camera's agreement. */}
        <p className="estimate-note">{analysis.engineCheck ? sc.confirmed : sc.unconfirmed}</p>
        {tools}
        <ReportFit token={token} locale={brand.locale} />
        <div className="report-sections">
          <details id="perhiasan" className="report-section">
            <summary data-track="report-section-jewelry">{sc.sectionJewelry}</summary>
            <FaceFitNote shape={trial?.face?.shape} locale={brand.locale} />
            {jewelry}
          </details>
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
        <details id="perhiasan" className="report-section">
          <summary>{sc.sectionJewelry}</summary>
          {jewelry}
        </details>
      </>}
      <p className="privacy-note">{copy.private}</p>
      <ReportPreferences token={token} locale={brand.locale} social={env().PUBLIC_SOCIAL_URL} />
      <PrivacyControls token={token} locale={brand.locale} />
      <ReportOpen token={token} />
      <OpenSection />
    </div>
  );
}

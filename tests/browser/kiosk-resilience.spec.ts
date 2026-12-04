import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { paletteVersion } from "@/domains/color-analysis/swatches";
import { rankTrial } from "@/domains/color-analysis/trial-ranking";
import { classifySeason, prototype, seasonFor, seasonTones } from "@/domains/color-analysis/seasons";
import { skinFeatures } from "@/domains/color-analysis/measurement";

const db = new PrismaClient();
test.afterAll(() => db.$disconnect());

// A fake camera cannot show a face, so the development fixture stands in for the capture result.
function lightSpringFixture() {
  const target = prototype("light-spring");
  const contrast = 0.24 + target.clarity / 0.6 * 0.1;
  const lightness = (target.depth + 4.2 + 0.875) / (0.07 + 0.025 * (1 - contrast) / (1 + contrast));
  const hue = (57 + 7 * target.temperature) * Math.PI / 180;
  const season = classifySeason({ skin: skinFeatures([lightness, 20 * Math.cos(hue), 20 * Math.sin(hue)]), contrast })!;
  const tones = seasonTones(season.season);
  const trial = {
    ...rankTrial([lightness, 12, 18], paletteVersion, { tones, quality: "mixed" })!,
    gold: seasonFor(season.season).metal, season: season.season,
  };
  return { trial, season };
}

test("the kiosk shows a season result, retries a failed handoff and resets an unscanned kiosk", async ({
  page,
  context,
}) => {
  const store = await db.store.findFirstOrThrow({
    where: { code: "PURI", organization: { slug: "sinar-fajar" } },
  });
  const key = "device_" + randomBytes(32).toString("base64url");
  await db.device.create({
    data: {
      organizationId: store.organizationId,
      storeId: store.id,
      label: "Resilience fixture",
      keyHash: createHash("sha256").update(key).digest("hex"),
    },
  });
  await context.addCookies([
    { name: "inaura_device", value: key, url: "http://127.0.0.1:3308" },
  ]);
  const fixture = lightSpringFixture();
  expect(fixture.season.season).toBe("light-spring");
  await page.addInitScript((value) => {
    (window as Window & { __seasonFixture?: unknown }).__seasonFixture = value;
    navigator.mediaDevices.getUserMedia = async () => {
      const target = document.createElement("canvas");
      target.width = 640;
      target.height = 480;
      const context = target.getContext("2d")!;
      context.fillStyle = "#808080";
      context.fillRect(0, 0, 640, 480);
      const stream = target.captureStream(2);
      const track = stream.getVideoTracks()[0];
      const stop = track.stop.bind(track);
      track.stop = () => {
        document.documentElement.setAttribute("data-camera-stopped", "true");
        stop();
      };
      return stream;
    };
  }, fixture);
  await page.clock.install();
  await page.goto("/kiosk");
  await expect(page.getByRole("link", { name: "Masuk staf" })).toHaveCount(0);
  await expect(page.getByText("Hubungkan perangkat")).toHaveCount(0);
  await expect(page.getByLabel("Sinar Fajar Signature")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Temukan musim warna Anda" })).toBeVisible();
  const started = page.waitForResponse((response) => response.url().endsWith("/api/kiosk/sessions"));
  await page.getByRole("button", { name: "Mulai", exact: true }).click();
  const session = (await (await started).json()).data;
  expect(session.trialStation.mode).toBe("trial");
  await expect(page.getByRole("heading", { name: "Sebelum mulai" })).toBeVisible();
  // The comparison and manual palette paths are gone.
  await expect(page.getByRole("button", { name: "Bandingkan tanpa kamera" })).toHaveCount(0);
  await page.getByRole("button", { name: "Nyalakan kamera" }).click();
  await expect(page.getByRole("heading", { name: "Posisikan wajah Anda" })).toBeVisible();
  await expect(page.locator("video")).toBeVisible();
  await expect.poll(() => page.locator("video").evaluate((el: HTMLVideoElement) => el.videoWidth)).toBe(640);

  // The first report request reaches the server but its response is lost.
  await page.route("**/api/kiosk/report", async (route) => {
    const response = await route.fetch();
    expect(response.ok()).toBeTruthy();
    await route.abort();
  }, { times: 1 });
  await page.getByRole("button", { name: "Analisis warna saya" }).click();
  await expect(page.getByRole("heading", { name: "Light Spring", level: 1 })).toBeVisible();
  await expect(page.getByText("Musim Semi Terang", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Palet terbaik Anda" })).toBeVisible();
  await expect(page.getByText("Persik", { exact: true })).toBeVisible();
  await expect(page.getByText("Emas kuning", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kurang cocok untuk Anda" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-camera-stopped", "true");
  await expect(page.locator("video")).toHaveCount(0);
  // The measurement JSON stays in a collapsed staff panel.
  const readout = page.locator("details.readout");
  await expect(readout.locator("pre")).toBeHidden();
  await readout.locator("summary").click();
  await expect(readout.locator("pre")).toContainText('"season": "light-spring"');
  await expect(readout.locator("pre")).toContainText('"method": "season-16-v1"');

  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("img", { name: "Pindai untuk membuka laporan" })).toHaveCount(0);
  const testLink = page.getByRole("link", { name: "Buka laporan (uji coba)" });
  await expect(testLink).toHaveCount(0);
  let blocked = false;
  await page.route("**/api/kiosk/events", async (route) => {
    if (!blocked && route.request().postDataJSON()?.event?.name === "qr_displayed") {
      blocked = true;
      await route.abort();
    } else await route.continue();
  });
  const savedReport = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/kiosk/report" && response.ok());
  await page.getByRole("button", { name: "Coba lagi" }).click();
  const saved = await savedReport;
  expect(saved.request().postDataJSON()).toMatchObject({ result: { kind: "trial", season: "light-spring", gold: "yellow" } });
  const { reportUrl } = (await saved.json()).data;
  await expect(testLink).toHaveAttribute("href", reportUrl);
  await expect(page.getByRole("img", { name: "Pindai untuk membuka laporan" })).toBeVisible();
  await expect.poll(() => blocked).toBe(true);
  const analysis = await db.colorAnalysis.findFirstOrThrow({ where: { sessionId: session.sessionId } });
  expect(analysis).toMatchObject({ methodVersion: "season-16-v1", source: "AUTOMATIC", toneGroups: ["pale", "vivid"] });
  expect(analysis.paletteSnapshot).toMatchObject({ kind: "camera-trial", season: "light-spring", gold: "yellow" });

  await page.clock.fastForward(61000);
  await expect(page.getByRole("heading", { name: "Temukan musim warna Anda" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Pindai untuk membuka laporan" })).toHaveCount(0);
  await expect(testLink).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => db.interactionEvent.count({
    where: { sessionId: session.sessionId, name: "qr_displayed" },
  })).toBe(1);
  expect(await db.interactionEvent.count({ where: { sessionId: session.sessionId, name: "color_result_viewed" } })).toBe(1);
  expect(await db.mobileReportToken.count({ where: { sessionId: session.sessionId, revokedAt: null } })).toBe(1);
  expect(await db.recommendationRun.count({ where: { sessionId: session.sessionId } })).toBe(0);
  expect(await db.interactionEvent.count({ where: { sessionId: session.sessionId, name: "mobile_report_opened" } })).toBe(0);
});

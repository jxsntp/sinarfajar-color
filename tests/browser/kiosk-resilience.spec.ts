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
  return { trial, season, skin: [lightness, 12, 18] };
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
  await expect(page.getByRole("link", { name: "Staff sign in" })).toHaveCount(0);
  await expect(page.getByText("Connect device")).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Sinar Fajar Signature" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "FREE Color Analysis" })).toBeVisible();
  const started = page.waitForResponse((response) => response.url().endsWith("/api/kiosk/sessions"));
  await page.getByRole("button", { name: "Find My True Season", exact: true }).click();
  const session = (await (await started).json()).data;
  expect(session.trialStation.mode).toBe("trial");
  await expect(page.getByRole("heading", { name: "Before we start" })).toBeVisible();
  // The comparison and manual palette paths are gone.
  await expect(page.getByRole("button", { name: "Bandingkan tanpa kamera" })).toHaveCount(0);
  await page.getByRole("button", { name: "Yes, I understand" }).click();
  await expect(page.getByRole("heading", { name: "Position your face" })).toBeVisible();
  await expect(page.locator("video")).toBeVisible();
  await expect.poll(() => page.locator("video").evaluate((el: HTMLVideoElement) => el.videoWidth)).toBe(640);

  // The first report request reaches the server but its response is lost.
  await page.route("**/api/kiosk/report", async (route) => {
    const response = await route.fetch();
    expect(response.ok()).toBeTruthy();
    await route.abort();
  }, { times: 1 });
  await page.getByRole("button", { name: "Analyze my colors" }).click();
  // A short countdown asks the customer to hold still and look at the lens before frames are taken.
  await expect(page.getByText("Sit still. Focus on the camera dot and don't move.")).toBeVisible();
  // The customer confirms the season by comparing two drapes on the live camera, three times.
  await expect(page.getByRole("heading", { name: "Which makes your face look brighter?" })).toBeVisible();
  for (const round of [1, 2, 3]) {
    await expect(page.getByText(`Comparison ${round} of 3`)).toBeVisible();
    await expect(page.getByRole("button", { name: "Option A" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Option B" })).toBeVisible();
    await expect(page.locator(".drape-panel video")).toHaveCount(2);
    // Both sides looking the same keeps the camera's order.
    await page.getByRole("button", { name: "They look the same" }).click();
  }
  await expect(page.getByRole("heading", { name: "Light Spring", level: 1 })).toBeVisible();
  await expect(page.getByText("Chosen by comparing colors on your own face", { exact: false })).toBeVisible();
  // The season name stands alone, with no line above it.
  await expect(page.getByText("Your color season", { exact: false })).toHaveCount(0);
  // The kiosk is in English, so the Indonesian season name is not shown.
  await expect(page.getByText("Musim Semi Terang", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Your best colors" })).toBeVisible();
  await expect(page.getByText("Peach", { exact: true })).toBeVisible();
  // All three golds are listed, best first.
  await expect(page.locator(".season-metals li strong")).toHaveText(["Yellow gold", "Rose gold", "White gold"]);
  // The kiosk shows a snapshot; colors to avoid and jewelry picks are on the phone.
  await expect(page.getByRole("heading", { name: "Less flattering for you" })).toHaveCount(0);
  await expect(page.getByText("This is a summary.", { exact: false })).toBeVisible();
  // The QR code is locked behind two quick questions: the report is issued after the first, shown after the second.
  await expect(page.getByText("Answer the 2 quick questions to unlock your QR code.")).toBeVisible();
  await expect(page.getByText("Question 1 of 2")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-camera-stopped", "true");
  await expect(page.locator("video")).toHaveCount(0);
  // The measurement JSON stays in a collapsed staff panel.
  const readout = page.locator("details.readout");
  await expect(readout.locator("pre")).toBeHidden();
  await readout.locator("summary").click();
  await expect(readout.locator("pre")).toContainText('"season": "light-spring"');
  await expect(readout.locator("pre")).toContainText('"method": "season-16-v2"');
  await expect(readout.locator("pre")).toContainText('"agreement": "confirmed"');
  await page.getByRole("button", { name: "Yes, they suit me" }).click();
  await expect(page.getByText("How likely are you to recommend Sinar Fajar to other people?")).toBeVisible();
  await expect(page.getByText("Question 2 of 2")).toBeVisible();

  await expect(page.getByRole("alert")).toBeVisible();
  // The QR code stays locked until the recommend answer; the retry buttons appear with it.
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  const rated = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/kiosk/feedback");
  await page.getByRole("button", { name: "9", exact: true }).click();
  const ratedResponse = await rated;
  expect(ratedResponse.status(), await ratedResponse.text()).toBe(200);
  await expect(page.getByText("Thank you! Scan the QR code for your full results.")).toBeVisible();
  await expect(page.getByText("Scan to take your colors home")).toBeVisible();
  await expect(page.getByRole("img", { name: "Scan to open your report" })).toHaveCount(0);
  const testLink = page.getByRole("link", { name: "Open report (test)" });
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
  await page.getByRole("button", { name: "Try again" }).click();
  const saved = await savedReport;
  expect(saved.request().postDataJSON()).toMatchObject({
    result: { kind: "trial", season: "light-spring", cameraSeason: "light-spring", gold: "yellow" },
  });
  const { reportUrl } = (await saved.json()).data;
  await expect(testLink).toHaveAttribute("href", reportUrl);
  await expect(page.getByRole("img", { name: "Scan to open your report" })).toBeVisible();
  await expect.poll(() => blocked).toBe(true);
  const analysis = await db.colorAnalysis.findFirstOrThrow({ where: { sessionId: session.sessionId } });
  expect(analysis).toMatchObject({
    methodVersion: "season-16-v2", source: "AUTOMATIC", toneGroups: ["pale", "vivid"], engineCheck: "confirmed",
  });
  await expect.poll(() => db.interactionEvent.count({
    where: { sessionId: session.sessionId, name: "color_fit_yes", channel: "KIOSK" },
  })).toBe(1);
  await expect.poll(() => db.interactionEvent.count({
    where: { sessionId: session.sessionId, name: "ui_interaction", target: { in: ["camera-start", "camera-analyze", "drape-same", "fit-yes"] } },
  })).toBeGreaterThanOrEqual(4);
  expect(analysis.paletteSnapshot).toMatchObject({ kind: "camera-trial", season: "light-spring", gold: "yellow" });
  await expect.poll(() => db.feedback.findMany({ where: { sessionId: session.sessionId, subject: "recommend" }, select: { rating: true } }))
    .toEqual([{ rating: 9 }]);

  await page.clock.fastForward(61000);
  await expect(page.getByRole("heading", { name: "FREE Color Analysis" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Scan to open your report" })).toHaveCount(0);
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

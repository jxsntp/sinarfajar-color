import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { paletteVersion } from "@/domains/color-analysis/swatches";
import { seasonTrial } from "@/domains/color-analysis/trial-ranking";
import { cameraNotice } from "@/domains/color-analysis/stations";

const db = new PrismaClient();
test.use({ actionTimeout: 15_000 });
test.afterAll(() => db.$disconnect());

// After signing up, the customer sees the result and every piece picked for them, with nothing to choose first.
test("a season report shows all its pieces right after sign-up", async ({ browser, request }) => {
  test.setTimeout(150_000);
  const store = await db.store.findFirstOrThrow({ where: { code: "PURI", organization: { slug: "sinar-fajar" } } });
  const key = "device_" + randomBytes(32).toString("base64url");
  const device = await db.device.create({ data: {
    organizationId: store.organizationId, storeId: store.id, label: "Season pieces test",
    keyHash: createHash("sha256").update(key).digest("hex"),
  } });
  const started = await request.post("/api/kiosk/sessions", { headers: { Authorization: "Bearer " + key } });
  const { sessionId, credential } = (await started.json()).data;
  const consent = await db.consent.create({ data: {
    organizationId: store.organizationId, sessionId, granted: true, purpose: "local_camera", version: cameraNotice,
  } });
  const result = { ...seasonTrial([65, 12, 18], paletteVersion, "light-summer")!, faceShape: "diamond", cameraSeason: "light-summer" };
  const issued = await request.post("/api/kiosk/report", {
    headers: { Authorization: "Bearer " + credential },
    data: { result, reportCredential: "report_" + randomBytes(32).toString("base64url"), cameraConsentId: consent.id },
  });
  expect(issued.status(), await issued.text()).toBe(201);
  const { reportUrl } = (await issued.json()).data;
  const phone = await browser.newContext({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true });
  try {
    const mobile = await phone.newPage();
    const fits = async () => expect(await mobile.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    // Before sign-up only a few colors are sent, not the season, gold or face.
    const html = await (await mobile.goto(reportUrl))!.text();
    expect(html).not.toMatch(/Light Summer|Musim Panas|diamond face|White gold/i);
    await expect(mobile.locator(".gate-teaser span")).toHaveCount(5);
    await fits();
    await mobile.getByLabel("Name", { exact: true }).fill("Pieces Test");
    await mobile.getByLabel("Email", { exact: true }).fill("uji@example.test");
    await mobile.getByLabel("Phone number", { exact: true }).fill("0811 555 0199");
    await mobile.getByRole("checkbox").check();
    // Opening the link runs nothing; the customer's sign-up tap does.
    expect(await db.recommendationRun.count({ where: { sessionId } })).toBe(0);
    await mobile.getByRole("button", { name: "Open my result" }).click();

    await expect(mobile.getByRole("heading", { name: "Light Summer" })).toBeVisible();
    await expect(mobile.getByRole("heading", { name: "Jewelry for you" })).toBeVisible();
    const pieces = mobile.locator(".jewel-pick");
    await expect(pieces).toHaveCount(8, { timeout: 50_000 });
    for (const name of ["Necklaces", "Earrings", "Bracelets", "Rings"]) {
      const row = mobile.getByRole("region", { name, exact: true }).locator(".jewel-pick");
      await expect(row).toHaveCount(2);
      await expect(row.nth(0)).toContainText("White gold");
      await expect(row.nth(1)).toContainText("Rose gold");
    }
    await mobile.locator("#perhiasan").screenshot({ path: "test-results/jewelry.png" });
    await fits();
    await pieces.nth(7).scrollIntoViewIfNeeded();
    // Every rank up to the eighth is accepted as an impression.
    await expect.poll(() => db.interactionEvent.count({ where: { sessionId, name: "recommendation_impression", rank: { gt: 5 } } }),
      { timeout: 20_000 }).toBeGreaterThan(0);
    await pieces.nth(0).click();
    await expect(mobile.getByRole("dialog").getByRole("button", { name: "Show staff" })).toBeVisible();
    // Every piece says why it suits the customer's face.
    const why = mobile.getByRole("dialog").getByRole("region", { name: "Why it suits your face" });
    await expect(why).toContainText("Your face shape: diamond");
    await expect(why).toContainText("suits your face because it softens the angles around your cheekbones.");
    // The pop-up adds a fixed line about the piece's own gold, below the reason.
    await expect(why.locator(".medal-gold")).toHaveText("White gold is the best gold for your cool coloring.");
    await expect(mobile.locator("#perhiasan .jewel-gold")).toHaveText("White gold suits your cool coloring best, and rose gold goes well too.");
    await expect(why).not.toContainText("camera result");
    await mobile.getByRole("button", { name: "Close" }).click();
    // A reload reads the saved pieces.
    await mobile.reload();
    await expect(pieces).toHaveCount(8);
    expect(await db.recommendationRun.count({ where: { sessionId } })).toBe(1);
    // A saved AI explanation takes the place of the standard sentence, marked as AI. No AI is called here.
    const run = await db.recommendationRun.findFirstOrThrow({ where: { sessionId } });
    const written = "Your diamond face has beautiful cheekbones and a delicate chin. The soft, round shape of this necklace sits just below and brings out both.";
    await db.recommendationRun.update({ where: { id: run.id }, data: {
      returnedRanking: (run.returnedRanking as object[]).map((row) => ({ ...row, explanation: written })),
    } });
    await mobile.reload();
    await pieces.nth(0).click();
    await expect(why).toContainText(written);
    await expect(why).toContainText("Written by AI");
    await fits();
  } finally {
    await phone.close();
    await request.post("/api/mobile/privacy", {
      headers: { Authorization: "Bearer " + reportUrl.split("/").pop() }, data: { action: "erase", confirm: "delete" },
      // Erasing over the shared database can take longer than the default request time.
      timeout: 60_000,
    });
    await db.device.delete({ where: { id: device.id } }).catch(() => {});
  }
});

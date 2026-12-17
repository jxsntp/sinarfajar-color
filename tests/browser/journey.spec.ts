import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomBytes, randomUUID } from "node:crypto";
import { identity } from "../support/identity";
const db = new PrismaClient();
test.afterAll(async () => {
  // Archive the fixture again so it never shows in the real catalog or recommendations.
  await db.product.updateMany({ where: { sku: fixtureSku, organization: { slug: "sinar-fajar" } }, data: { archived: true } });
  await db.$disconnect();
});

/** The journey needs one known necklace; it brings its own instead of relying on catalog data. */
const fixtureSku = "TEST-JOURNEY-N01";
const fixtureName = "Journey Test Pendant";
const fixtureBrand = "Browser Test Atelier";
async function fixtureProduct(organizationId: string, archived: boolean) {
  const brandKey = { organizationId, name: fixtureBrand };
  const brand = await db.brand.upsert({ where: { organizationId_name: brandKey }, create: brandKey, update: {} });
  const key = { organizationId, sku: fixtureSku };
  await db.product.upsert({
    where: { organizationId_sku: key },
    create: { ...key, brandId: brand.id, name: fixtureName, category: "necklace", goldColor: "yellow", purity: "18K", archived },
    update: { archived },
  });
}

test("registered kiosk hands off a private mobile report and staff can retrieve its channel history", async ({
  page,
  browser,
  request,
}) => {
  const org = await db.organization.findUniqueOrThrow({
    where: { slug: "sinar-fajar" },
  });
  await fixtureProduct(org.id, false);
  const operator = await identity(db, org.id);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email", { exact: true }).fill(operator.email);
  await page.getByLabel("Password").fill(operator.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Store operations" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Pilot KPI scorecard" })).toBeVisible();
  // The AI laboratory was removed (2026-12-14).
  await expect(page.getByRole("link", { name: "AI laboratory" })).toHaveCount(0);
  await page.getByRole("link", { name: "Administration", exact: true }).click();
  await page.getByLabel("Device name").fill("Browser test kiosk");
  await page.getByRole("button", { name: "Register device" }).click();
  const key = page.locator(".device-key code");
  await expect(key).toHaveText(/^device_/);
  const credential = await key.innerText();
  // The new device is listed without its key.
  await expect(page.getByRole("cell", { name: /Browser test kiosk/ }).first()).toBeVisible();

  const kiosk = await browser.newContext();
  const screen = await kiosk.newPage();
  await screen.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await screen.goto("http://127.0.0.1:3308/kiosk");
  await screen.getByRole("button", { name: "Find My True Season", exact: true }).click();
  await screen.getByLabel("Device key").fill(credential);
  const enrollment = screen.waitForResponse((r) =>
    r.url().endsWith("/api/kiosk/enroll"),
  );
  await screen.getByRole("button", { name: "Connect device" }).click();
  expect((await enrollment).status()).toBe(200);
  const start = screen.waitForResponse((r) =>
    r.url().endsWith("/api/kiosk/sessions"),
  );
  await screen.getByRole("button", { name: "Find My True Season", exact: true }).click();
  const session = (await (await start).json()).data;
  await screen.getByRole("button", { name: "Yes, I understand" }).click();
  await expect(screen.getByText("The camera could not open. Check camera permission and try again.")).toBeVisible();
  await expect.poll(() => db.interactionEvent.count({
    where: { sessionId: session.sessionId, name: "camera_capture_failed" },
  })).toBe(1);
  expect(
    await db.recommendationRun.count({
      where: { sessionId: session.sessionId },
    }),
  ).toBe(0);
  // The kiosk offers only the camera analysis. The report API still accepts an uncertain result,
  // so this journey issues one for a customer whose camera was unavailable and follows it on the phone.
  const handoff = await request.post("/api/kiosk/report", {
    headers: { Authorization: "Bearer " + session.credential },
    data: {
      result: { kind: "uncertain", reason: "capture_unavailable" },
      reportCredential: "report_" + randomBytes(32).toString("base64url"),
    },
  });
  expect(handoff.ok()).toBeTruthy();
  const { reportPath, reportUrl } = (await handoff.json()).data;
  expect(reportUrl).toBe("http://127.0.0.1:3308" + reportPath);
  await screen.getByRole("button", { name: "End session" }).click();
  await expect(
    screen.getByRole("heading", { name: "FREE Color Analysis" }),
  ).toBeVisible();
  expect(
    (
      await request.get(reportPath, {
        headers: { "User-Agent": "link-preview", Purpose: "prefetch" },
      })
    ).ok(),
  ).toBeTruthy();
  expect(
    await db.interactionEvent.count({
      where: { sessionId: session.sessionId, channel: "MOBILE" },
    }),
  ).toBe(0);
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const mobile = await phone.newPage();
  // A phone browser without a share sheet (as in many in-app browsers).
  await mobile.addInitScript(() => { Object.defineProperty(navigator, "canShare", { value: undefined }); });
  await mobile.bringToFront();
  const response = await mobile.goto(reportUrl);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  // Sinar Fajar collects contact details before the result opens; nothing of the result is on the page yet.
  await expect(mobile.getByRole("heading", { name: "Satu langkah lagi" })).toBeVisible();
  await expect(mobile.getByRole("heading", { name: "Palet pribadi Anda" })).toHaveCount(0);
  expect((await request.get(reportPath + "/product/" + fixtureSku, { maxRedirects: 0 })).status()).toBe(307);
  await mobile.getByLabel("Nama", { exact: true }).fill("Rina Putri");
  await mobile.getByLabel("Email", { exact: true }).fill("rina@example.test");
  await mobile.getByLabel("Nomor telepon", { exact: true }).fill("0812 555 0199");
  await mobile.getByRole("button", { name: "Buka hasil saya" }).click();
  await expect(mobile.getByText("Periksa kembali data Anda", { exact: false })).toHaveCount(0);
  await mobile.getByRole("checkbox").check();
  await mobile.getByRole("button", { name: "Buka hasil saya" }).click();
  await expect(
    mobile.getByRole("heading", { name: "Palet pribadi Anda" }),
  ).toBeVisible();
  await expect(
    mobile.getByRole("heading", { name: "Belum yakin", exact: true }),
  ).toBeVisible();
  await expect(mobile.getByRole("listitem").filter({ hasText: "Putih lembut" })).toBeVisible();
  await expect
    .poll(() =>
      db.interactionEvent.count({
        where: { sessionId: session.sessionId, channel: "MOBILE" },
      }),
    )
    .toBe(1);
  expect((await request.get(reportPath + "/discover")).ok()).toBeTruthy();
  expect((await request.get(reportPath + "/product/" + fixtureSku)).status()).toBe(
    404,
  );
  expect((await request.get("/api/mobile/recommendations")).status()).toBe(405);
  expect(
    (
      await request.post("/api/mobile/recommendations", {
        headers: { Authorization: "Bearer " + session.credential },
      })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.post("/api/mobile/recommendations", {
        headers: { Authorization: "Bearer " + reportPath.split("/").pop() },
      })
    ).status(),
  ).toBe(400);
  expect(
    await db.recommendationRun.count({
      where: { sessionId: session.sessionId },
    }),
  ).toBe(0);
  // Phones get the card as an image to press and hold, so it can go to Photos rather than Files.
  await mobile.getByRole("button", { name: "Simpan kartu palet" }).click();
  const saved = mobile.getByRole("dialog", { name: "Simpan kartu palet" });
  expect(await saved.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1080);
  await saved.getByRole("button", { name: "Tutup" }).click();
  await expect.poll(() => db.interactionEvent.count({ where: { sessionId: session.sessionId, name: "results_saved" } })).toBe(1);
  await mobile.getByText("Preferensi pemasaran", { exact: true }).click();
  await mobile.getByRole("button", { name: "Izinkan pemasaran" }).click();
  await expect(mobile.getByText("Pilihan tersimpan.")).toBeVisible();
  expect(await db.consent.count({ where: { sessionId: session.sessionId, purpose: "marketing", granted: true } })).toBe(1);
  // Jewelry is on the report itself; nothing runs until the customer asks.
  expect(await db.recommendationRun.count({ where: { sessionId: session.sessionId } })).toBe(0);
  // The jewelry section starts closed.
  await expect(mobile.getByRole("button", { name: "Temukan perhiasan saya" })).toBeHidden();
  await mobile.getByText("Perhiasan pilihan untuk Anda", { exact: true }).click();
  await mobile.getByLabel("Kategori", { exact: true }).fill("necklace");
  // The real necklaces are recommendable too; the brand keeps the test on its own piece.
  await mobile.getByLabel("Merek", { exact: true }).fill(fixtureBrand);
  await mobile.getByRole("button", { name: "Temukan perhiasan saya" }).click();
  await expect(
    mobile.getByRole("heading", { name: "Pilihan Anda" }),
  ).toBeVisible();
  await phone.setOffline(true);
  await expect(mobile.getByText("Rekomendasi belum dapat diperbarui.", { exact: false })).toBeVisible();
  await expect(mobile.getByRole("link", { name: fixtureName })).toHaveCount(0);
  await phone.setOffline(false);
  await mobile.getByRole("link", { name: fixtureName }).click();
  await expect(
    mobile.getByRole("heading", { name: fixtureName }),
  ).toBeVisible();
  await expect
    .poll(() =>
      db.interactionEvent.count({
        where: { sessionId: session.sessionId, name: "product_detail_viewed" },
      }),
    )
    .toBe(1);
  await phone.setOffline(true);
  await expect(mobile.getByRole("heading", { name: fixtureName })).toHaveCount(0);
  await phone.setOffline(false);
  await expect(mobile.getByRole("heading", { name: fixtureName })).toBeVisible();
  await mobile.getByText("Minta dihubungi nanti", { exact: true }).click();
  await mobile.getByLabel("Hubungi saya lewat").selectOption("email");
  await mobile
    .getByLabel("Email untuk tindak lanjut")
    .fill("customer@example.test");
  await mobile.getByRole("button", { name: "Kirim permintaan" }).click();
  await expect(mobile.getByText("Permintaan tersimpan.")).toBeVisible();
  expect(
    await db.productInquiry.count({
      where: { sessionId: session.sessionId, status: "contact_later" },
    }),
  ).toBe(1);
  const log = {
    sessionId: session.sessionId,
    event: {
      id: randomUUID(),
      name: "staff_session_reviewed",
      occurredAt: new Date().toISOString(),
    },
  };
  expect(
    (await page.request.post("/api/events", { data: log })).ok(),
  ).toBeTruthy();
  const history = await page.request.get(
    "/api/events?sessionId=" + session.sessionId,
  );
  const events: { channel: string }[] = (await history.json()).data;
  expect(new Set(events.map((e) => e.channel))).toEqual(
    new Set(["KIOSK", "MOBILE", "STAFF"]),
  );
  expect(
    (
      await page.request.post("/api/reports/revoke", {
        data: { sessionId: session.sessionId },
      })
    ).ok(),
  ).toBeTruthy();
  expect((await request.get(reportPath)).status()).toBe(404);
  await db.membership.update({
    where: {
      userId_organizationId: {
        userId: operator.userId,
        organizationId: org.id,
      },
    },
    data: { role: "MARKETING_ANALYST" },
  });
  expect((await page.request.post("/api/devices", { data: {} })).status()).toBe(
    403,
  );
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: "Administration" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await kiosk.close();
  await phone.close();
});

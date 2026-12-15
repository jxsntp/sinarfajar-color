import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { identity } from "../support/identity";

const db = new PrismaClient();
test.afterAll(() => db.$disconnect());
test("shows staff a piece from the phone and routes a WhatsApp follow-up to the queue", async ({
  page,
  browser,
  request,
}) => {
  const slug = "retail-" + randomUUID();
  const org = await db.organization.create({
    data: { name: "Retail browser test", slug },
  });
  const { id: storeId } = await db.store.create({
    data: { organizationId: org.id, code: "TEST", name: "Retail test store" },
  });
  const key = "device_" + randomBytes(32).toString("base64url");
  await db.device.create({
    data: {
      organizationId: org.id,
      storeId,
      label: "Browser kiosk",
      keyHash: createHash("sha256").update(key).digest("hex"),
    },
  });
  const brand = await db.brand.create({
    data: { organizationId: org.id, name: "Test jeweler" },
  });
  const product = await db.product.create({
    data: {
      organizationId: org.id,
      brandId: brand.id,
      name: "Pearl Necklace",
      sku: "TEST-NECKLACE",
      category: "necklace",
      goldColor: "yellow",
      purity: "18K",
    },
  });
  await db.inventory.create({
    data: {
      organizationId: org.id,
      storeId,
      productId: product.id,
      onHand: 2,
      price: "250000.00",
      displayLocation: "Cabinet 3",
    },
  });
  const operator = await identity(db, org.id);
  await page.goto("/login");
  await page.getByLabel("Organization", { exact: true }).fill(slug);
  await page.getByLabel("Email").fill(operator.email);
  await page.getByLabel("Password").fill(operator.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Customers to contact" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 430, height: 932 });
  const start = await request.post("/api/kiosk/sessions", {
    headers: { Authorization: "Bearer " + key },
  });
  expect(start.ok()).toBeTruthy();
  const { sessionId, credential } = (await start.json()).data;
  const issued = await request.post("/api/kiosk/report", {
    headers: { Authorization: "Bearer " + credential },
    data: { profile: "warm", palette: ["#D4A475"] },
  });
  expect(issued.ok()).toBeTruthy();
  const { reportUrl } = (await issued.json()).data;

  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const mobile = await phone.newPage();
  await mobile.goto(reportUrl);
  await mobile.getByRole("link", { name: "Jelajahi perhiasan" }).click();
  await mobile.getByRole("button", { name: "Temukan perhiasan saya" }).click();
  await mobile.getByRole("link", { name: "Pearl Necklace" }).click();
  // In the store: the customer turns the phone to staff. No ticket, no staff action.
  await mobile.getByRole("button", { name: "Tunjukkan ke staf" }).click();
  const staffCard = mobile.getByRole("dialog", { name: "Tunjukkan ke staf" });
  await expect(staffCard.getByText("TEST-NECKLACE")).toBeVisible();
  await expect(staffCard.getByRole("heading", { name: "Pearl Necklace" })).toBeVisible();
  await expect.poll(() => db.interactionEvent.count({ where: { sessionId, name: "staff_card_shown" } })).toBe(1);
  await staffCard.getByRole("button", { name: "Tutup" }).click();
  await expect(staffCard).toHaveCount(0);
  // Try-ons and in-store requests are gone from the phone.
  await expect(mobile.getByText("Minta coba di toko")).toHaveCount(0);

  // Leaving the store: a WhatsApp follow-up, registering inline because picks needed no registration.
  await mobile.getByText("Minta dihubungi nanti", { exact: true }).click();
  await mobile.getByLabel("Nama").fill("Sari Dewi");
  await mobile.getByLabel("Nomor telepon").fill("0811 555 0123");
  await mobile.getByLabel("Email untuk tindak lanjut").fill("sari@example.test");
  await mobile.getByRole("button", { name: "Kirim permintaan" }).click();
  await expect(mobile.getByText("Permintaan tersimpan.")).toBeVisible();

  await page.bringToFront();
  const card = page.locator("article").filter({ hasText: "Pearl Necklace" });
  await expect(card.getByText("Cabinet 3", { exact: false })).toBeVisible({ timeout: 15000 });
  await expect(card.getByRole("link", { name: "Message on WhatsApp" })).toHaveAttribute("href", /wa\.me\/628115550123/);
  await expect(card.getByRole("button", { name: "Bought it" })).toHaveCount(0);
  await card.getByRole("button", { name: "Contacted" }).click();
  await expect(card.getByText("Completed", { exact: true })).toBeVisible();
  await expect(page.getByText("Record a staff try-on")).toHaveCount(0);

  // Staff assist: open the customer's report link from the queue and see their picks.
  await page.getByRole("link", { name: /Assist a customer/ }).click();
  await expect(page.getByRole("heading", { name: "Assist a customer" })).toBeVisible();
  await page.getByLabel("Customer report link").fill(reportUrl);
  await page.getByRole("button", { name: "Open", exact: true }).click();
  // The customer registered for the follow-up, so staff see their first name.
  await expect(page.getByRole("heading", { name: "Helping Sari" })).toBeVisible();
  await expect(page.getByText("Pearl Necklace")).toBeVisible();
  await page.getByLabel("Customer report link").fill("not a report link");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.getByText(/Scan the customer's report QR|wasn't found/)).toBeVisible();
  await phone.close();
});

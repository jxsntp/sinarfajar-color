import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";

const db = new PrismaClient();
let deviceId: string | undefined;
test.afterAll(async () => {
  // Leave no test kiosk behind in the shared database.
  if (deviceId) await db.device.delete({ where: { id: deviceId } }).catch(() => undefined);
  await db.$disconnect();
});

test("the idle TV loop takes over after 45 seconds and a touch returns to the start screen", async ({ page, context }) => {
  const store = await db.store.findFirstOrThrow({ where: { code: "PURI", organization: { slug: "sinar-fajar" } } });
  const key = "device_" + randomBytes(32).toString("base64url");
  deviceId = (await db.device.create({
    data: { organizationId: store.organizationId, storeId: store.id, label: "Idle loop fixture", keyHash: createHash("sha256").update(key).digest("hex") },
  })).id;
  await context.addCookies([{ name: "inaura_device", value: key, url: "http://127.0.0.1:3308" }]);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.clock.install();
  await page.goto("/kiosk");
  const start = page.getByRole("button", { name: "Find My True Season" });
  await expect(start).toBeVisible();
  await expect(page.getByTestId("attract-loop")).toHaveCount(0);
  await page.clock.fastForward(46000);
  const loop = page.getByTestId("attract-loop");
  await expect(loop).toBeVisible();
  await expect(loop.getByText("Which of the 16 color seasons are you?")).toBeVisible();
  await page.clock.fastForward(7500);
  await expect(loop.getByText("Skin that glows")).toBeVisible();
  await page.clock.fastForward(7500);
  await expect(loop.getByText("No minimum purchase :)")).toBeVisible();
  await page.mouse.click(960, 540);
  await expect(loop).toHaveCount(0);
  // Waking the screen does not start a session.
  await expect(start).toBeVisible();
  expect(await db.customerSession.count({ where: { deviceId } })).toBe(0);
});

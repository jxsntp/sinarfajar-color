import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { issue } from "@/lib/credentials";
import { identity } from "../support/identity";
import type { StaffScope } from "@/domains/authentication/access";
import { registerDevice } from "@/domains/devices/service";
import { startSession, issueReport } from "@/domains/sessions/service";
import { activate } from "@/domains/recommendations/discovery";
import { customerAction, submitCustomerAction } from "@/domains/inquiries/customer";
import { requestOperation } from "@/domains/operations/workflow";
import { customerRequests } from "@/domains/inquiries/queue";
import { operationStore } from "@/domains/operations/store";
import { assistView } from "@/domains/operations/assist";
import { eventRows, feedbackRows, requestRows, sessionRows } from "@/domains/analytics/raw-export";
import { dayKey } from "@/domains/analytics/report";

let staff: StaffScope, colleague: StaffScope, foreign: StaffScope;
let store: { organizationId: string; storeId: string };
let otherStore: { organizationId: string; storeId: string };
let kiosk: string;
const sku = "OPERATIONS-SKU",
  barcode = "8712345678910",
  otherSku = "ADD-ON";

beforeAll(async () => {
  const org = await db.organization.create({
    data: { name: "Operations test", slug: "ops-" + randomUUID() },
  });
  const orgId = org.id;
  const first = await db.store.create({
    data: { organizationId: orgId, name: "Store A", code: "STORE-A" },
  });
  const second = await db.store.create({
    data: { organizationId: orgId, name: "Store B", code: "STORE-B" },
  });
  store = { organizationId: orgId, storeId: first.id };
  otherStore = { organizationId: orgId, storeId: second.id };
  const members = [
    await identity(db, orgId),
    await identity(db, orgId),
    await identity(db, orgId),
  ];
  [staff, colleague, foreign] = members.map(({ userId }, index) => ({
    userId,
    organizationId: orgId,
    storeId: index === 2 ? second.id : first.id,
    role: "SALES_ASSOCIATE" as const,
  }));
  for (const member of [staff, colleague, foreign])
    await db.membership.update({
      where: {
        userId_organizationId: { organizationId: orgId, userId: member.userId },
      },
      data: { role: "SALES_ASSOCIATE", storeId: member.storeId },
    });
  kiosk = (
    await registerDevice(
      { ...staff, role: "ORG_ADMIN", storeId: null },
      first.id,
      "Operations kiosk",
      "KIOSK",
    )
  ).credential;
  const brand = await db.brand.create({
    data: { organizationId: orgId, name: "Operations brand" },
  });
  for (const [productSku, category] of [
    [sku, "necklace"],
    [otherSku, "ring"],
  ]) {
    const product = await db.product.create({
      data: {
        organizationId: orgId,
        brandId: brand.id,
        sku: productSku,
        barcode: productSku === sku ? barcode : null,
        name: productSku,
        category,
        goldColor: "yellow",
        purity: "18K",
      },
    });
    await db.inventory.create({
      data: {
        ...store,
        productId: product.id,
        displayLocation: "Cabinet A",
        onHand: 4,
        price: "100.25",
      },
    });
  }
});
afterAll(() => db.$disconnect());
afterEach(() => vi.unstubAllEnvs());
async function journey() {
  const session = await startSession(kiosk);
  const token = issue("report");
  await issueReport(session.credential, {
    profile: "warm",
    palette: ["#F1D0AA"],
    reportCredential: token,
  });
  const selection = await activate(token, randomUUID(), {
    category: "necklace",
  });
  return { sessionId: session.sessionId, token, runId: selection.runId };
}
async function transition(
  staffer: StaffScope,
  id: string,
  kind: "inquiry",
  state: "ACKNOWLEDGED" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED",
) {
  return requestOperation(staffer, { action: "transition", id, kind, state });
}

it("routes follow-ups to the originating store and lets one associate mark them contacted", async () => {
  const { token, sessionId, runId } = await journey();
  // In-store help and try-ons are no longer requests (2026-12-15).
  for (const request of [
    { action: "inquiry", sku, runId, mode: "in_store" },
    { action: "tryon", sku, runId, mode: "in_store" },
  ])
    expect(customerAction.safeParse(request).success).toBe(false);
  await submitCustomerAction(token, { action: "inquiry", sku, runId, mode: "later", email: "later@example.test" });
  const request = await db.productInquiry.findFirstOrThrow({ where: { sessionId } });
  const queue = await customerRequests(store, staff.userId);
  expect(queue.requests.find((row) => row.id === request.id)?.product.location).toBe("Cabinet A");
  expect((await customerRequests(otherStore, foreign.userId)).requests).toEqual([]);
  await expect(operationStore(staff, otherStore.storeId)).rejects.toMatchObject({ status: 404 });
  await expect(transition(foreign, request.id, "inquiry", "COMPLETED")).rejects.toMatchObject({ status: 404 });
  // No claiming step: whoever contacts the customer marks it done in one tap, and only once.
  const results = await Promise.allSettled([
    transition(staff, request.id, "inquiry", "COMPLETED"),
    transition(colleague, request.id, "inquiry", "COMPLETED"),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(await db.interactionEvent.count({ where: { sessionId, name: "request_completed" } })).toBe(1);
  expect((await db.productInquiry.findUniqueOrThrow({ where: { id: request.id } })).fulfillmentState).toBe("COMPLETED");
});

it("records the customer's Show staff tap as in-store engagement with no staff action", async () => {
  const { token, sessionId, runId } = await journey();
  // No registration is needed to see picks or show them to staff.
  expect(await db.customerRegistration.count({ where: { sessionId } })).toBe(0);
  await submitCustomerAction(token, { action: "show_staff", sku, runId });
  await submitCustomerAction(token, { action: "show_staff", sku, runId });
  const shown = await db.interactionEvent.findMany({ where: { sessionId, name: "staff_card_shown" } });
  expect(shown).toHaveLength(2);
  expect(shown[0]).toMatchObject({ channel: "MOBILE", runId, rank: 1 });
  // Nothing reaches the staff queue, and only recommended pieces can be shown.
  expect(await db.productInquiry.count({ where: { sessionId } })).toBe(0);
  await expect(submitCustomerAction(token, { action: "show_staff", sku: otherSku, runId })).rejects.toMatchObject({ code: "product_unavailable" });
});

it("sends WhatsApp follow-ups to the registered number and shows staff a WhatsApp link", async () => {
  const { token, sessionId, runId } = await journey();
  // WhatsApp needs a registered phone number.
  await expect(
    submitCustomerAction(token, { action: "inquiry", sku, runId, mode: "later", contact: "whatsapp" }),
  ).rejects.toMatchObject({ code: "contact_required" });
  await db.customerRegistration.create({
    data: { organizationId: store.organizationId, sessionId, name: "Sari Dewi", email: "sari@example.test", phone: "0811-555-0123" },
  });
  await submitCustomerAction(token, { action: "inquiry", sku, runId, mode: "later", contact: "whatsapp" });
  const inquiry = await db.productInquiry.findFirstOrThrow({ where: { sessionId } });
  expect(inquiry).toMatchObject({ channel: "later", status: "contact_whatsapp", contactEmail: null });
  const row = (await customerRequests(store, staff.userId)).requests.find((r) => r.id === inquiry.id);
  expect(row?.whatsapp).toMatch(/^https:\/\/wa\.me\/628115550123\?text=/);
  expect(decodeURIComponent(row!.whatsapp!.split("text=")[1])).toContain("Sari Dewi");
  // Email follow-ups still work and carry no WhatsApp link.
  const other = await journey();
  await submitCustomerAction(other.token, { action: "inquiry", sku, runId: other.runId, mode: "later", email: "later@example.test" });
  const emailed = await db.productInquiry.findFirstOrThrow({ where: { sessionId: other.sessionId } });
  expect(emailed).toMatchObject({ status: "contact_later", contactEmail: "later@example.test" });
  expect((await customerRequests(store, staff.userId)).requests.find((r) => r.id === emailed.id)?.whatsapp).toBeNull();
});

it("shows staff a customer's season and picks from their report QR without opening it as the customer", async () => {
  const { token, sessionId } = await journey();
  await db.customerRegistration.create({
    data: { organizationId: store.organizationId, sessionId, name: "Rina Kusuma", email: "rina@example.test", phone: "+62 812 000 1111" },
  });
  const view = await assistView(staff, "https://color.example.test/results/" + token);
  expect(view.sessionId).toBe(sessionId);
  expect(view.firstName).toBe("Rina");
  expect(view.picks.map((pick) => pick.sku)).toContain(sku);
  // A staff scan is not the customer's QR handoff, and every view is audited.
  expect((await db.mobileReportToken.findFirstOrThrow({ where: { sessionId } })).handedOffAt).not.toBeNull();
  expect(await db.privacyAudit.count({ where: { organizationId: store.organizationId, actorId: staff.userId, action: "assist_report_viewed" } })).toBeGreaterThan(0);
  // The bare token works too; another store's associate and unknown codes get nothing.
  expect((await assistView(staff, token)).sessionId).toBe(sessionId);
  await expect(assistView(foreign, token)).rejects.toMatchObject({ code: "store_unavailable" });
  await expect(assistView(staff, "https://color.example.test/results/" + "x".repeat(43))).rejects.toMatchObject({ code: "report_unavailable" });
  await expect(assistView(staff, "not a report")).rejects.toMatchObject({ code: "report_unavailable" });
});

it("does not record a QR handoff when staff scan a report the customer never opened", async () => {
  const session = await startSession(kiosk);
  const token = issue("report");
  await issueReport(session.credential, { profile: "warm", palette: ["#F1D0AA"], reportCredential: token });
  await assistView(staff, token);
  expect((await db.mobileReportToken.findFirstOrThrow({ where: { sessionId: session.sessionId } })).handedOffAt).toBeNull();
});

it("exports the whole journey as row-level CSVs without contact details", async () => {
  const { token, sessionId, runId } = await journey();
  await db.customerRegistration.create({
    data: { organizationId: store.organizationId, sessionId, name: "Export Person", email: "export@example.test", phone: "0811-000-2222" },
  });
  await db.feedback.create({ data: { organizationId: store.organizationId, sessionId, subject: "recommend", rating: 9 } });
  await submitCustomerAction(token, { action: "show_staff", sku, runId });
  await submitCustomerAction(token, { action: "inquiry", sku, runId, mode: "later", contact: "whatsapp" });
  const followUp = await db.productInquiry.findFirstOrThrow({ where: { sessionId } });
  await transition(staff, followUp.id, "inquiry", "COMPLETED");

  const manager = { ...staff, role: "STORE_MANAGER" as const };
  const today = dayKey(new Date());
  const filter = { from: today, to: today };
  // Associates cannot export analytics; managers only see their own store.
  await expect(sessionRows(staff, filter)).rejects.toMatchObject({ code: "permission_denied" });
  await expect(sessionRows(manager, { ...filter, store: otherStore.storeId })).rejects.toMatchObject({ code: "store_unavailable" });

  const sessions = await sessionRows(manager, filter);
  const header = sessions.split("\r\n")[0];
  const row = sessions.split("\r\n").find((line) => line.startsWith('"' + sessionId));
  expect(header).toContain('"QR scanned"');
  expect(row).toBeDefined();
  const cell = (name: string) => JSON.parse("[" + row! + "]")[JSON.parse("[" + header + "]").indexOf(name)];
  expect(cell("Phone registered")).toBe("yes");
  expect(cell("QR scanned")).toBe("yes");
  expect(cell("Shown to staff")).toBe("1");
  expect(cell("Follow-up requests")).toBe("1");
  expect(cell("Recommend score (1-10)")).toBe("9");
  expect(sessions).not.toContain("Export Person");
  expect(sessions).not.toContain("export@example.test");

  const requests = await requestRows(manager, filter);
  const request = requests.split("\r\n").find((line) => line.startsWith('"' + followUp.id));
  expect(request).toContain('"whatsapp"');
  expect(request).toContain('"completed"');
  expect(await eventRows(manager, filter)).toContain('"' + sessionId + '"');
  expect(await feedbackRows(manager, filter)).toContain('"recommend","9","1-10"');
});

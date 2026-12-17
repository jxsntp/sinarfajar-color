import { randomUUID } from "node:crypto";
import { registerTrial } from "@/domains/sessions/registration";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { identity } from "../support/identity";
import { registerDevice } from "@/domains/devices/service";
import {
  startSession,
  issueReport,
  resetSession,
} from "@/domains/sessions/service";
import { activate, readResult } from "@/domains/recommendations/discovery";
import {
  saveProduct,
  savePartner,
  archiveProduct,
  ProductCatalogService,
} from "@/domains/catalog/service";
import { importCatalog } from "@/domains/catalog/csv";
import { productInput } from "@/domains/catalog/input";
import type { StaffScope } from "@/domains/authentication/access";

let admin: StaffScope, storeId: string, device: string;
const sample = productInput.parse({
  sku: "TEST-A",
  name: "Synthetic ring",
  brand: "Pilot",
  manufacturer: "Forge",
  category: "ring",
  goldColor: "yellow",
  purity: "18K",
  price: "100.50",
  onHand: 3,
  styleTags: ["classic"],
  weightGrams: "2.500",
  gemstones: "Quartz",
  displayLocation: "A2",
});
beforeAll(async () => {
  const org = await db.organization.create({
    data: {
      slug: "ranking-" + randomUUID(),
      name: "Ranking fixture",
      rankingSettings: {
        strategy: "openrouter",
        model: "test/model",
        provider: "TestProvider",
      },
    },
  });
  const who = await identity(db, org.id);
  admin = {
    userId: who.userId,
    organizationId: org.id,
    role: "ORG_ADMIN",
    storeId: null,
  };
  storeId = (
    await db.store.create({
      data: { organizationId: org.id, name: "One", code: "ONE" },
    })
  ).id;
  device = (await registerDevice(admin, storeId, "Kiosk", "KIOSK")).credential;
  await db.$transaction((tx) =>
    saveProduct(tx, admin, storeId, sample, "create"),
  );
});
afterAll(() => db.$disconnect());
afterEach(() => vi.unstubAllEnvs());
function setupMock() {
  vi.stubEnv("ENABLE_MOBILE_EXPERIMENT", "false");
  vi.stubEnv("OPENROUTER_API_KEY", "synthetic-unit-key");
  vi.stubEnv("OPENROUTER_EXPLAIN_MODEL", "test/model");
  vi.stubEnv("OPENROUTER_EXPLAIN_PROVIDER", "TestProvider");
}
const explanation = "A warm yellow gold ring that brings out the glow of your palette.";
function reply(explanations: { sku: string; text: string }[], cost = 0.0004) {
  return Response.json({
    choices: [{ message: { content: JSON.stringify({ explanations }) } }],
    usage: { prompt_tokens: 100, completion_tokens: 20, cost },
  });
}
async function report() {
  const session = await startSession(device);
  const handoff = await issueReport(session.credential, {
    profile: "warm",
    palette: ["#fefefe"],
  });
  await resetSession(session.credential);
  const token = handoff.reportPath.split("/").pop()!;
  // The report opens only after the customer signs up (2026-12-16).
  await registerTrial(token, { name: "Sari Dewi", email: "sari@example.test", phone: "0811-555-0123", agreed: true });
  return { session, token };
}
function validReply(_url: RequestInfo | URL, init?: RequestInit) {
  const body = JSON.parse(String(init?.body));
  const input: { pieces: { sku: string }[] } = JSON.parse(body.messages[1].content);
  return reply(input.pieces.map(({ sku }) => ({ sku, text: explanation })));
}
it("previews, imports, edits and archives with scoped audit history", async () => {
  const csv =
    "Code,name,brand,category,goldColor,purity,price,onHand\nCSV-1,Band,Seed,ring,white,18K,45.25,1";
  const source = { storeId, csv, mapping: { sku: "Code" }, commit: false };
  expect((await importCatalog(admin, source)).valid).toBe(true);
  expect(
    (await importCatalog(admin, { ...source, commit: true })).imported,
  ).toBe(1);
  const duplicate = await importCatalog(admin, {
    ...source,
    csv: csv + "\nCSV-2,Band,Seed,ring,white,18K,1,1",
    commit: true,
  });
  expect(duplicate.imported).toBe(0);
  expect(duplicate.rows[0].errors).toContain("SKU already in catalog");
  const patch = {
    ...sample,
    sku: "CSV-1",
    photoPath: admin.organizationId + "/synthetic.png",
  };
  await db.$transaction((tx) => saveProduct(tx, admin, storeId, patch, "edit"));
  const maker = await savePartner(admin, "manufacturer", "Fixture maker");
  await savePartner(admin, "manufacturer", "Renamed maker", maker.id);
  await archiveProduct(admin, "CSV-1");
  expect(
    await db.catalogAudit.count({
      where: { organizationId: admin.organizationId, subject: "CSV-1" },
    }),
  ).toBe(3);
  const service = new ProductCatalogService(),
    scope = { organizationId: admin.organizationId, storeId };
  // Recommendations come from the active catalog: budget, stock and store do not limit them.
  expect((await service.eligible(scope, { maxBudget: "100.49" })).map((p) => p.sku)).toEqual(["TEST-A"]);
  expect(await service.eligible(scope, { requiredGold: "white" })).toEqual([]);
  expect(
    (
      await service.eligible(scope, {
        category: "ring",
        requiredBrand: "Pilot",
        requiredPurity: "18k",
        maxBudget: "100.50",
      })
    ).map((p) => p.sku),
  ).toEqual(["TEST-A"]);
  expect(
    (await service.eligible({ ...scope, storeId: randomUUID() }, {})).map((p) => p.sku),
  ).toEqual(["TEST-A"]);
});
it("explains the rules' picks once for concurrent requests, binds idempotency to input and rechecks live facts", async () => {
  setupMock();
  const { session, token } = await report();
  const transport = vi.fn(
    async (url: RequestInfo | URL, init?: RequestInit) => {
      await new Promise((r) => setTimeout(r, 120));
      return validReply(url, init);
    },
  );
  const key = randomUUID(),
    prefs = { style: "classic", maxBudget: "105.00" };
  await expect(
    activate(session.credential, key, prefs, transport),
  ).rejects.toMatchObject({ status: 401 });
  expect(transport).not.toHaveBeenCalled();
  const results = await Promise.all([
    activate(token, key, prefs, transport),
    activate(token, randomUUID(), prefs, transport),
  ]);
  expect(new Set(results.map((r) => r.runId)).size).toBe(1);
  const result = await activate(token, key, prefs, transport);
  expect(result.items[0].sku).toBe("TEST-A");
  expect(result.items[0].explanation).toBe(explanation);
  expect(transport).toHaveBeenCalledTimes(1);
  const body = JSON.parse(String(transport.mock.calls[0][1]?.body));
  expect(body.model).toBe("test/model");
  expect(body.provider).toMatchObject({ only: ["TestProvider"], data_collection: "deny" });
  expect(JSON.stringify(body)).not.toContain(session.sessionId);
  expect(JSON.stringify(body)).not.toContain("displayLocation");
  expect(JSON.stringify(body)).not.toContain(token);
  await expect(
    activate(token, key, { style: "other" }, transport),
  ).rejects.toMatchObject({ status: 409 });
  const run = await db.recommendationRun.findUniqueOrThrow({
    where: { id: result.runId },
  });
  expect(run).toMatchObject({ schemaValid: true, strategy: "rules", fallback: false, modelIdentifier: "test/model", providerName: "TestProvider" });
  expect(run.inputTokens).toBe(100);
  expect(Number(run.inferenceCost)).toBe(0.0004);
  // Prices are quoted in store, so none is shown; archiving a product withdraws it from live results.
  expect((await readResult(token, result.runId)).items[0].price).toBeNull();
  await db.product.updateMany({ where: { organizationId: admin.organizationId, sku: "TEST-A" }, data: { archived: true } });
  expect((await activate(token, key, prefs, transport)).items).toEqual([]);
  const changed = await activate(token, randomUUID(), prefs, transport);
  expect(changed.runId).not.toBe(result.runId);
  expect(changed.items).toEqual([]);
  expect(transport).toHaveBeenCalledTimes(1);
  await db.product.updateMany({ where: { organizationId: admin.organizationId, sku: "TEST-A" }, data: { archived: false } });
});
it("keeps the rule reason when the AI output is invalid or fails its fact check, and accounts for the cost", async () => {
  setupMock();
  const { token } = await report();
  const transport = vi.fn(async () =>
    Response.json({
      choices: [{ message: { content: JSON.stringify({ recommendations: [{ sku: "TEST-A", rank: 1 }] }) } }],
      usage: { prompt_tokens: 95, completion_tokens: 15, cost: 0.0003 },
    }),
  );
  const result = await activate(token, randomUUID(), {}, transport);
  expect(result.items.map((p) => [p.sku, p.explanation])).toEqual([["TEST-A", null]]);
  expect(result.items[0].reason.length).toBeGreaterThan(0);
  const run = await db.recommendationRun.findUniqueOrThrow({ where: { id: result.runId } });
  expect(run).toMatchObject({ fallback: false, schemaValid: false, failureCategory: "explanation_invalid_output", strategy: "rules" });
  expect(Number(run.inferenceCost)).toBe(0.0003);
  expect(await db.interactionEvent.count({ where: { runId: result.runId, name: "recommendation_explanation_fallback" } })).toBe(1);
  await activate(token, randomUUID(), {}, transport);
  expect(transport).toHaveBeenCalledTimes(1);
  // Claims the catalog does not support (a price, another metal, a stone it lacks) are dropped.
  for (const text of [
    "Only Rp two million today, a ring that suits your warm palette.",
    "This white gold ring flatters your warm palette beautifully.",
    "A diamond ring that flatters your warm palette beautifully.",
    "A ring with 18K warmth that flatters your palette beautifully.",
  ]) {
    const next = await report();
    const checked = await activate(next.token, randomUUID(), {}, vi.fn(async () => reply([{ sku: "TEST-A", text }])));
    expect(checked.items[0].explanation).toBeNull();
    const failed = await db.recommendationRun.findUniqueOrThrow({ where: { id: checked.runId } });
    expect(failed.failureCategory).toBe("explanation_no_valid_explanation");
  }
});
it("bounds retries and reserves quota and cost before dispatch", async () => {
  setupMock();
  const first = await report();
  const transport = vi.fn(async () => new Response(null, { status: 429 }));
  const result = await activate(first.token, randomUUID(), {}, transport);
  expect(transport).toHaveBeenCalledTimes(2);
  expect(result.items.length).toBe(1);
  vi.stubEnv("AI_DAILY_REQUESTS", "1");
  const second = await report();
  const limited = await activate(second.token, randomUUID(), {}, transport);
  expect(
    (
      await db.recommendationRun.findUniqueOrThrow({
        where: { id: limited.runId },
      })
    ).failureCategory,
  ).toBe("explanation_quota");
  vi.stubEnv("AI_DAILY_REQUESTS", "100");
  vi.stubEnv("AI_RUN_USD", "0.000001");
  const third = await report();
  const capped = await activate(third.token, randomUUID(), {}, transport);
  expect(
    (
      await db.recommendationRun.findUniqueOrThrow({
        where: { id: capped.runId },
      })
    ).failureCategory,
  ).toBe("explanation_cost_limit");
  expect(transport).toHaveBeenCalledTimes(2);
});
it("keeps unknown charges unknown on timeout and never retries an ambiguous paid call", async () => {
  setupMock();
  const { token } = await report();
  const transport = vi.fn(async () => {
    throw new DOMException("Timed out", "TimeoutError");
  });
  const result = await activate(token, randomUUID(), {}, transport);
  const run = await db.recommendationRun.findUniqueOrThrow({
    where: { id: result.runId },
  });
  expect(run).toMatchObject({
    failureCategory: "explanation_timeout",
    inferenceCost: null,
    fallback: false,
  });
  expect((await readResult(token, result.runId)).items[0].explanation).toBeNull();
  expect(transport).toHaveBeenCalledTimes(1);
});

it("withholds a SKU that is archived while its explanation is written", async () => {
  setupMock();
  const { token } = await report();
  const transport = vi.fn(
    async (url: RequestInfo | URL, init?: RequestInit) => {
      await db.product.updateMany({ where: { organizationId: admin.organizationId, sku: "TEST-A" }, data: { archived: true } });
      return validReply(url, init);
    },
  );
  try {
    const result = await activate(token, randomUUID(), {}, transport);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(result.items).toEqual([]);
    expect(
      await db.recommendationItem.count({ where: { runId: result.runId } }),
    ).toBe(0);
    expect(
      await db.interactionEvent.count({
        where: { runId: result.runId, name: "recommendation_generated" },
      }),
    ).toBe(0);
    expect(
      await db.interactionEvent.count({
        where: { runId: result.runId, name: "recommendation_no_matches" },
      }),
    ).toBe(1);
  } finally {
    await db.product.updateMany({ where: { organizationId: admin.organizationId, sku: "TEST-A" }, data: { archived: false } });
  }
});

it("ranks with rules and assigns no experiment arm", async () => {
  setupMock();
  const { token } = await report();
  const transport = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => validReply(url, init));
  const result = await activate(token, randomUUID(), { minBudget: "100.00", maxBudget: "101.00" }, transport);
  const run = await db.recommendationRun.findUniqueOrThrow({ where: { id: result.runId } });
  expect(run).toMatchObject({ assignedStrategy: "rules", strategy: "rules" });
  // The one AI call is the explanation, never a ranking.
  expect(transport).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(transport.mock.calls[0][1]?.body)).response_format.json_schema.name).toBe("piece_explanations");
});

it("ignores stock age and excludes ungrounded preference text from provider data", async () => {
  setupMock();
  vi.stubEnv("INVENTORY_MAX_AGE_MINUTES", "5");
  const scope = { organizationId: admin.organizationId, storeId };
  await db.inventory.updateMany({ where: scope, data: { verifiedAt: new Date(0) } });
  try {
    expect((await new ProductCatalogService().eligible(scope, {})).map((p) => p.sku)).toEqual(["TEST-A"]);
  } finally {
    await db.$transaction((tx) => saveProduct(tx, admin, storeId, sample, "edit"));
  }
  const { token } = await report();
  const marker = "Fixture instruction-like text";
  const transport = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    expect(String(init?.body)).not.toContain(marker);
    return validReply(url, init);
  });
  expect((await activate(token, randomUUID(), { style: marker }, transport)).items.length).toBe(1);
  expect(transport).toHaveBeenCalledTimes(1);
});

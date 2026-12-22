import { describe, expect, it, vi, afterEach } from "vitest";
import { explanationBody, explanationRequest, explanationSettings, factChecked, storedExplanations } from "@/domains/recommendations/explanations";
import type { Candidate } from "@/domains/catalog/service";

const piece = (over: Partial<Candidate>): Candidate => ({
  id: "1", sku: "SF-R01", name: "Aurora Ring", category: "ring", brand: "Sinar Fajar", goldColor: "rose",
  purity: "18K", price: null, currency: "IDR", weightGrams: null, gemstones: null, styleTags: ["classic"],
  occasionTags: ["daily"], photoPath: null, ...over,
} as Candidate);
const ring = piece({});
const drop = piece({ id: "3", sku: "SF-E03", name: "Vela Earrings", category: "earring", jewelryType: "drop", direction: "vertical" });
const necklace = piece({ id: "2", sku: "SF-N02", name: "Lumi Necklace", category: "necklace", goldColor: "yellow" });

afterEach(() => vi.unstubAllEnvs());

describe("AI explanation fact check", () => {
  it("accepts a plain explanation that sticks to the piece's facts", () => {
    expect(factChecked("This rose gold ring echoes the soft warmth of your palette.", ring, [ring, necklace])).toBe(true);
    expect(factChecked("Cincin emas rose ini tampak lembut dan anggun di tangan Anda.", ring, [ring, necklace])).toBe(true);
  });
  it("rejects numbers, prices, guarantees, links and stock claims", () => {
    for (const text of [
      "A rose gold ring in 18K that flatters your palette.",
      "Only Rp a little today for this rose gold ring, so warm.",
      "Harga spesial untuk cincin emas rose yang hangat ini.",
      "Guaranteed to flatter you: a rose gold ring for daily wear.",
      "Still in stock: a rose gold ring that suits your palette.",
      "See www.example.test for this rose gold ring and more.",
    ]) expect(factChecked(text, ring, [ring])).toBe(false);
  });
  it("rejects another metal, an unlisted stone or another chosen piece", () => {
    expect(factChecked("This white gold ring brightens your cool palette.", ring, [ring])).toBe(false);
    expect(factChecked("Cincin emas kuning ini cocok untuk palet Anda.", ring, [ring])).toBe(false);
    expect(factChecked("A rose gold ring with a diamond that suits you.", ring, [ring])).toBe(false);
    expect(factChecked("A rose gold ring with a diamond that suits you.", piece({ gemstones: "Diamond" }), [ring])).toBe(true);
    expect(factChecked("Pair it with the Lumi Necklace for a soft rose look.", ring, [ring, necklace])).toBe(false);
  });
  it("rejects text that is too short, too long or spans lines", () => {
    expect(factChecked("Suits you.", ring, [ring])).toBe(false);
    expect(factChecked("A rose gold ring. ".repeat(20), ring, [ring])).toBe(false);
    expect(factChecked("A rose gold ring that suits\nyour warm palette.", ring, [ring])).toBe(false);
  });
});

describe("AI explanation of the face match", () => {
  const reason = "Its soft, round shape suits your face because it softens the angles around your cheekbones.";
  const suits = { shape: "diamond" as const, reason };
  const palette = { version: null, method: null, quality: null, source: "camera_trial", toneGroups: [], swatches: [],
    season: "light-summer", faceShape: "diamond" } as never;
  it("leaves the wording free, but allows only the estimated face shape", () => {
    for (const text of [reason, "Soft curves like these are lovely with your cheekbones.", "Your diamond face and this gentle curve belong together.",
      "This rose gold ring echoes the soft warmth of your palette.", "A quiet little ring, but it has just the right glow for you."])
      expect(factChecked(text, drop, [drop], suits), text).toBe(true);
    for (const text of ["Its slim line lengthens your round face beautifully.", "Its curves flatter your heart-shaped face so softly.",
      "Its curves are lovely because your face is oval and soft.", "Garis rampingnya cocok untuk wajah bulat Anda."])
      expect(factChecked(text, drop, [drop], suits), text).toBe(false);
    // The face shape is not a claim about stones, but a stone still is.
    expect(factChecked("A sparkling diamond ring that flatters your diamond face.", drop, [drop], suits)).toBe(false);
  });
  it("stays kind and short", () => {
    for (const text of ["This ring makes your cheeks look slimmer.", "Its curves hide the flaws of your diamond face.", "A gentle curve for your narrow chin.",
      "Its soft, round shape is lovely with your cheekbones. ".repeat(6)])
      expect(factChecked(text, drop, [drop], suits), text).toBe(false);
  });
  it("rejects a shortened metal name", () => {
    expect(factChecked("The polished rose stone is soft against your skin.", drop, [drop], suits)).toBe(false);
    expect(factChecked("The soft curve of this rose gold is lovely with your cheekbones.", drop, [drop], suits)).toBe(true);
  });
  it("leaves the gold and coloring to the page", () => {
    expect(factChecked("The long drop softens your cheekbones. White gold flatters your cool coloring.", drop, [drop], suits)).toBe(false);
    expect(factChecked("The long drop softly eases the angles around your cheekbones.", drop, [drop], suits)).toBe(true);
  });
  it("keeps the face out of ring and bracelet texts, and never ranks the gold as second best", () => {
    expect(factChecked("Its gentle wave softens the corners of your jaw.", ring, [ring], suits)).toBe(false);
    expect(factChecked("Its gentle wave looks graceful on your hand and catches the light.", ring, [ring], suits)).toBe(true);
    expect(factChecked("Rose gold is your second-best metal, so soft and warm.", ring, [ring], suits)).toBe(false);
  });
  it("lets a pearl piece say pearl, and only earrings speak of ears and eyes", () => {
    const pearl = piece({ name: "Open Pearl Ring" });
    expect(factChecked("The round pearl sits softly on your hand.", pearl, [pearl], suits)).toBe(true);
    expect(factChecked("The round pearl sits softly on your hand.", ring, [ring], suits)).toBe(false);
    expect(factChecked("This graceful piece brings out your eyes.", drop, [drop], suits)).toBe(true);
    expect(factChecked("This graceful piece brings out your eyes.", necklace, [necklace], suits)).toBe(false);
    expect(factChecked("The pendant gently draws the eye upward.", necklace, [necklace], suits)).toBe(true);
  });
  it("gives the model its reasons in everyday words, and no face for a ring", () => {
    const body = explanationBody([{ product: drop, reason, faceReason: reason }, { product: ring, reason, faceReason: reason }], palette, "en-US", { model: "m", provider: "P" });
    const { customer, pieces } = JSON.parse(body.messages[1].content);
    expect(customer).toMatchObject({ faceStyle: { why: expect.stringContaining("cheekbones") } });
    expect(pieces).toMatchObject([{ suitsFace: true, wornOn: "near the face", look: expect.stringContaining("hangs long") }, { suitsFace: false, wornOn: "hand" }]);
    expect(JSON.stringify(pieces)).not.toMatch(/vertical|second/);
    expect(JSON.stringify(customer)).not.toMatch(/coloring|goldOrder/);
  });
  it("shows the model no example face shape it could copy", () => {
    const body = explanationBody([{ product: drop, reason, faceReason: reason }], palette, "en-US", { model: "m", provider: "P" });
    expect(body.messages[0].content).not.toMatch(/\b(oval|round|square|heart|long|diamond|pear)(-shaped)? face/);
  });
  it("never adds length to a long face", () => {
    const long = { shape: "long" as const, reason };
    expect(factChecked("The wide drop adds a graceful length to your face.", drop, [drop], long)).toBe(false);
    expect(factChecked("The long drop gently lengthens your face.", drop, [drop], long)).toBe(false);
    expect(factChecked("The wide drop softly balances the length of your face.", drop, [drop], long)).toBe(true);
  });
  it("gives a phrase repeated from an earlier text the standard sentence instead", async () => {
    const other = { ...drop, sku: "SF-E04", name: "Mira Earrings" } as Candidate;
    const picks = [{ product: drop, reason, faceReason: reason }, { product: other, reason, faceReason: reason }];
    const first = "The long drop gently draws the eye past your cheekbones.";
    const { items } = await explanationRequest(picks, palette, "en-US", { model: "m", provider: "P" }).run(async () =>
      Response.json({ choices: [{ message: { content: JSON.stringify({ explanations: [
        { sku: drop.sku, text: first }, { sku: other.sku, text: "Its slim shape gently draws the eye past your cheekbones." }] }) } }] }));
    expect(items).toEqual({ [drop.sku]: first });
  });
  it("says nothing about the face without a match", () => {
    expect(factChecked("Its rounded curves softly frame your face every day.", drop, [drop], { shape: "diamond" })).toBe(false);
  });
  it("sends the match and keeps only the explanations that pass", async () => {
    const picks = [{ product: drop, reason, faceReason: reason }, { product: necklace, reason: "Reflects your preferred gold color." }];
    const good = "Your diamond face has lovely cheekbones. The soft, round shape of these earrings suits them.";
    let sent: { customer: { estimatedFaceShape: string }; pieces: Record<string, unknown>[] } | undefined;
    const { items } = await explanationRequest(picks, palette, "en-US", { model: "m", provider: "P" }).run(async (_url, init) => {
      sent = JSON.parse(JSON.parse(String(init?.body)).messages[1].content);
      return Response.json({ choices: [{ message: { content: JSON.stringify({ explanations: [
        { sku: drop.sku, text: good }, { sku: necklace.sku, text: good }] }) } }] });
    });
    expect(items).toEqual({ [drop.sku]: good });
    expect(sent!.customer.estimatedFaceShape).toBe("diamond");
    expect(sent!.pieces).toMatchObject([{ suitsFace: true, metal: "rose gold" }, { suitsFace: false }]);
  });
});

describe("AI explanation request", () => {
  it("uses the cheapest approved model by default and can be switched off", () => {
    expect(explanationSettings()).toEqual({ model: "upstage/solar-mini-4-5", provider: "Upstage" });
    vi.stubEnv("ENABLE_AI_EXPLANATIONS", "false");
    expect(explanationSettings()).toBeNull();
  });
  it("sends only catalog facts and the season, without prices or personal data, and denies data collection", () => {
    const body = explanationBody([{ product: ring, reason: "Reflects your preferred gold color." }], {
      version: null, method: null, quality: null, source: "camera_trial", toneGroups: [], swatches: [], season: "light-spring",
    } as never, "id-ID", { model: "m", provider: "P" });
    const text = body.messages[1].content;
    expect(body.provider).toMatchObject({ only: ["P"], data_collection: "deny", allow_fallbacks: false });
    expect(text).toContain("Indonesian");
    expect(text).toContain("SF-R01");
    expect(text).not.toMatch(/price|IDR|weightGrams|photoPath/);
  });
  it("reads explanations stored with the ranking snapshot", () => {
    expect(storedExplanations([{ sku: "A", rank: 1, reason: "r", explanation: "Nice." }, { sku: "B", rank: 2, reason: "r" }])).toEqual({ A: "Nice." });
    expect(storedExplanations(null)).toEqual({});
  });
});

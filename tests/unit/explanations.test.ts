import { describe, expect, it, vi, afterEach } from "vitest";
import { explanationBody, explanationSettings, factChecked, storedExplanations } from "@/domains/recommendations/explanations";
import type { Candidate } from "@/domains/catalog/service";

const piece = (over: Partial<Candidate>): Candidate => ({
  id: "1", sku: "SF-R01", name: "Aurora Ring", category: "ring", brand: "Sinar Fajar", goldColor: "rose",
  purity: "18K", price: null, currency: "IDR", weightGrams: null, gemstones: null, styleTags: ["classic"],
  occasionTags: ["daily"], photoPath: null, ...over,
} as Candidate);
const ring = piece({});
const necklace = piece({ id: "2", sku: "SF-N02", name: "Lumi Necklace", category: "necklace", goldColor: "yellow" });

afterEach(() => vi.unstubAllEnvs());

describe("AI explanation fact check", () => {
  it("accepts a plain explanation that sticks to the piece's facts", () => {
    expect(factChecked("This rose gold ring echoes the soft warmth of your palette.", ring, [ring, necklace])).toBe(true);
    expect(factChecked("Cincin emas rose ini menyatu lembut dengan warna kulit hangat Anda.", ring, [ring, necklace])).toBe(true);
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

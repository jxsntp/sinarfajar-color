import { z } from "zod";
import { seasonFor, metalOrder, isSeason } from "../color-analysis/seasons";
import { stylingReason } from "./reason-copy";
import type { Candidate } from "../catalog/service";
import type { PaletteContext } from "./palette-evidence";
import { aiLimits } from "./settings";
import { callStructured, estimateReservation, ProviderFailure } from "./openrouter";

/**
 * The rules engine decides which pieces a customer sees. The AI only rewrites the reason
 * for each chosen piece as a short personal explanation. Every explanation is checked
 * against the product's own facts; any that fails keeps the rule-based reason.
 */
export type ExplanationSettings = { model: string; provider: string };
export type Explanations = Record<string, string>;

/** The cheapest OpenRouter model with strict JSON output, served by its maker (Dec 2026). */
export const defaultExplainModel = "upstage/solar-mini-4-5";
export const defaultExplainProvider = "Upstage";

export function explanationSettings(): ExplanationSettings | null {
  const model = process.env.OPENROUTER_EXPLAIN_MODEL ?? defaultExplainModel;
  const provider = process.env.OPENROUTER_EXPLAIN_PROVIDER ?? defaultExplainProvider;
  if (process.env.ENABLE_AI_EXPLANATIONS === "false" || !model || !provider) return null;
  return { model, provider };
}

export const explainInstruction = [
  "You write one short explanation per jewelry piece for a single customer of a jewelry store.",
  "Explain why each piece suits the customer's color season, palette and gold match, in a warm, plain tone.",
  "If an estimated face shape is given, you may say how the piece frames the face, calling the shape estimated.",
  "Use only the facts given for that piece and the customer. Never invent materials, gemstones, sizes, prices, discounts, stock or guarantees.",
  "Do not write any numbers. Do not mention other pieces. One or two sentences, at most 200 characters.",
  "Write in the requested language. Return one entry for every SKU you are given.",
].join(" ");

const outputSchema = z.object({
  explanations: z.array(z.object({ sku: z.string(), text: z.string() }).strict()).max(5),
}).strict();

const gold: Record<string, RegExp> = {
  yellow: /\b(yellow gold|emas kuning)\b/i,
  rose: /\b(rose gold|emas rose|emas mawar|pink gold)\b/i,
  white: /\b(white gold|emas putih)\b/i,
};
const stones = /\b(diamond|berlian|intan|ruby|rubi|sapphire|safir|emerald|zamrud|pearl|mutiara|zircon|zirkon|crystal|kristal|gemstone|batu permata|permata)\b/i;
// Word stems, so "guaranteed", "discounted" or "certificate" are caught too.
const banned = /\b(rp|idr|harga|pric|diskon|discount|promo|murah|cheap|sale|stok|stock|gratis|free|garansi|guarant|warrant|sertifikat|certif|investasi|invest|limited|terbatas)|https?:|www\.|@/i;

/** True when the text makes no claim the product's facts do not support. */
export function factChecked(text: string, product: Candidate, others: Candidate[]) {
  const t = text.trim();
  if (t.length < 20 || t.length > 240 || /[\r\n]/.test(t) || /\d/.test(t) || banned.test(t)) return false;
  for (const [metal, pattern] of Object.entries(gold))
    if (metal !== product.goldColor && pattern.test(t)) return false;
  // A stone may be named only when the catalog lists that kind of stone for this piece.
  const listed = product.gemstones ?? "";
  if (stones.test(t) && !(stones.test(listed) && [...t.matchAll(new RegExp(stones, "gi"))].every((m) => listed.toLowerCase().includes(m[0].toLowerCase()))))
    return false;
  const lower = t.toLowerCase();
  return !others.some((o) => o.sku !== product.sku && (lower.includes(o.sku.toLowerCase()) ||
    (o.name.length > 4 && o.name.toLowerCase() !== product.name.toLowerCase() && lower.includes(o.name.toLowerCase()))));
}

export function explanationBody(
  picks: { product: Candidate; reason: string }[],
  palette: PaletteContext | null,
  locale: string,
  settings: ExplanationSettings,
) {
  const language = locale.toLowerCase().startsWith("id") ? "Indonesian" : "English";
  const lang = language === "Indonesian" ? "id" : "en";
  const season = palette?.season && isSeason(palette.season) ? seasonFor(palette.season) : null;
  const customer = {
    language,
    season: season?.name[lang] ?? null,
    seasonDescription: season?.description[lang] ?? null,
    bestColors: season?.colors.map((c) => c.name[lang]) ?? [],
    goldOrder: season ? metalOrder(season.id) : [],
    /** An estimate from the kiosk camera; the explanation may say "estimated" but must not state it as fact. */
    estimatedFaceShape: palette?.faceShape ?? null,
  };
  const pieces = picks.map(({ product: p, reason }) => ({
    sku: p.sku, name: p.name, category: p.category, goldColor: p.goldColor,
    gemstones: p.gemstones ?? null, hasStone: p.hasStone ?? null,
    type: p.jewelryType ?? null, shape: p.shape ?? null, profile: p.profile ?? null, finish: p.finish ?? null,
    style: p.styleTags, occasions: p.occasionTags,
    visibleColors: (p.visibleColors ?? []).map((c) => ({ part: c.role, color: c.label ?? c.colorFamily ?? c.appearance })),
    whyChosen: stylingReason(reason, locale),
  }));
  const c = aiLimits();
  return {
    model: settings.model,
    max_tokens: Math.min(c.AI_MAX_OUTPUT_TOKENS, 600),
    temperature: 0.3,
    provider: {
      only: [settings.provider],
      allow_fallbacks: false,
      require_parameters: true,
      data_collection: "deny",
      max_price: { prompt: c.AI_PROMPT_USD_PER_M, completion: c.AI_COMPLETION_USD_PER_M, request: 0 },
    },
    messages: [
      { role: "system", content: explainInstruction },
      { role: "user", content: JSON.stringify({ customer, pieces }) },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "piece_explanations",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["explanations"],
          properties: {
            explanations: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["sku", "text"],
                properties: { sku: { type: "string" }, text: { type: "string" } },
              },
            },
          },
        },
      },
    },
  };
}

export function explanationRequest(
  picks: { product: Candidate; reason: string }[],
  palette: PaletteContext | null,
  locale: string,
  settings: ExplanationSettings,
) {
  const body = explanationBody(picks, palette, locale, settings);
  return {
    estimate: estimateReservation(body),
    async run(transport: typeof fetch) {
      const { raw, usage } = await callStructured(body, transport);
      const parsed = outputSchema.safeParse(raw);
      if (!parsed.success) throw new ProviderFailure("invalid_output", usage, { schemaValid: false });
      const products = picks.map(({ product }) => product);
      const items: Explanations = {};
      for (const { sku, text } of parsed.data.explanations) {
        const product = products.find((p) => p.sku === sku);
        if (product && !items[sku] && factChecked(text, product, products)) items[sku] = text.trim();
      }
      return { items, usage };
    },
  };
}

/** Reads explanations stored with a run's ranking snapshot. */
export function storedExplanations(value: unknown): Explanations {
  const rows = z.array(z.object({ sku: z.string(), explanation: z.string().optional() }).passthrough()).safeParse(value);
  if (!rows.success) return {};
  return Object.fromEntries(rows.data.flatMap((r) => (r.explanation ? [[r.sku, r.explanation]] : [])));
}

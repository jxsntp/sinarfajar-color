import { z } from "zod";
import { stylingReason } from "./reason-copy";
import { jewelryCategory } from "./jewelry-categories";
import type { Candidate } from "../catalog/service";
import type { PaletteContext } from "./palette-evidence";
import { faceShapes, type FaceShape } from "../color-analysis/face-shape";
import { seasonCopy } from "../sessions/season-copy";
import { aiLimits } from "./settings";
import { callStructured, estimateReservation, ProviderFailure } from "./openrouter";

/**
 * The rules engine decides which pieces a customer sees. The AI only rewrites the reason
 * for each chosen piece as a short personal explanation. Every explanation is checked
 * against the product's own facts; any that fails keeps the rule-based reason.
 */
export type ExplanationSettings = { model: string; provider: string };
export type Explanations = Record<string, string>;
/** A chosen piece. `faceReason` is set only when the styling rules found that it suits the customer's face. */
export type Pick = { product: Candidate; reason: string; faceReason?: string };
/** Pieces per request. One request writes the whole report, so the AI sees all the pieces and does not repeat itself. */
export const explainBatch = 8;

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
  "You are a warm, honest stylist in a jewelry store. The store already picked these pieces for one customer. For each piece, explain why it is a good match, so that the customer feels sure about it.",
  "Write one or two short sentences, 12 to 22 words in total, about the piece's own design: its shape, size, finish or stones.",
  "The page already explains the gold color once for all pieces, so never talk about the metal, the customer's coloring or their skin.",
  "For a piece worn near the face, say what its look does for the customer's face and why, using faceStyle.why.",
  "For a piece worn on the hand, say what is lovely about its look on the hand or wrist. A ring or bracelet does nothing for a face, so never mention the face, jaw, chin or cheekbones there.",
  "When suitsFace is false, do not mention the face.",
  "Be concrete: name the feature and its effect. Never just say that it suits them.",
  "The page already shows the piece's name and the customer's face shape, so do not repeat them.",
  "Talk to the customer as 'you', in plain everyday words, like a friend with good taste. No sales talk, no filler.",
  "The customer reads all of them together: start each one differently and never reuse a phrase from another.",
  "Use words a customer would say. Never use catalog or styling terms such as horizontal, vertical, line, scale, profile, undertone, contrast, balanced, stone-free or 'match' rankings.",
  "Be kind: never criticize a feature or promise to change how they look. Use only the facts given: no other materials or stones, and no numbers, prices, stock or guarantees. Write metals in full, such as 'white gold'.",
  "Write in the requested language. Return one entry for every SKU you are given.",
].join(" ");

/** What the AI may praise about each face shape, and the styling rule behind the match. The customer never sees the rule. */
const faceStyles: Record<FaceShape, { lovely: string; why: string }> = {
  oval: { lovely: "natural harmony", why: "the face is already even, so soft, rounded lines keep that harmony" },
  round: { lovely: "beautiful soft curves", why: "the face is softly curved, so slim, longer lines add definition" },
  square: { lovely: "an elegant, defined jawline", why: "the jawline has clear lines, so curves soften them" },
  heart: { lovely: "lovely cheekbones and a delicate chin", why: "the chin is delicate, so shapes that are fuller at the bottom balance it" },
  long: { lovely: "graceful, elegant features", why: "the face is gracefully long, so short or wide shapes balance it; never add length" },
  diamond: { lovely: "beautiful cheekbones and a delicate chin", why: "the cheekbones are the highlight, so rounded shapes soften the angles around them" },
  pear: { lovely: "a confident, elegant jawline", why: "the jawline is the strongest line; earrings that sit close to the ear draw attention up to the eyes, and other light, graceful shapes balance it" },
};

const outputSchema = z.object({
  explanations: z.array(z.object({ sku: z.string(), text: z.string() }).strict()).max(explainBatch),
}).strict();

const gold: Record<string, RegExp> = {
  yellow: /\b(yellow gold|emas kuning)\b/i,
  rose: /\b(rose gold|emas rose|emas mawar|pink gold)\b/i,
  white: /\b(white gold|emas putih)\b/i,
};
const stones = /\b(diamond|berlian|intan|ruby|rubi|sapphire|safir|emerald|zamrud|pearl|mutiara|zircon|zirkon|crystal|kristal|gemstone|batu permata|permata)\b/i;
// Word stems, so "guaranteed", "discounted" or "certificate" are caught too.
const banned = /\b(rp|idr|harga|pric|diskon|discount|promo|murah|cheap|sale|stok|stock|gratis|(?<!-)free|garansi|guarant|warrant|sertifikat|certif|investasi|invest|limited|terbatas|flaw|imperfect|ugly|chubby|unflatter|jelek|gemuk|kekurangan)|https?:|www\.|@/i;

/** Unkind to read about your own face. */
const blunt = /\b(slimm|slimming|thinner|skinny|fat\b|plump|chubb|hid(?:e|es|ing)\b|correct(?:s|ing)?\b|(?:wide|big|narrow|heavy) (?:face|cheek|jaw|chin|forehead)|langsing|tirus)/i;
/** "Rose gold" shortened to "rose" reads as a flower or a stone. */
const bareMetal = /(?<!emas )\b(?:rose|white|yellow|pink)\b(?![ -]gold)/i;
const facial = /\b(faces?|facial|jaw|jawline|chin|cheeks?|cheekbones?|forehead|wajah|rahang|dagu|pipi|dahi)\b/i;
/** Phrases that name a face shape, such as "oval face", "heart-shaped face", "face is round" or "wajah bulat". */
const shapePhrase = (shape: FaceShape) => {
  const en = [...new Set([shape, seasonCopy("en-US").faceShapes[shape]])].join("|");
  const id = seasonCopy("id-ID").faceShapes[shape];
  return new RegExp("\\b(?:(?:" + en + ")(?:[- ]shaped)? fac(?:e|es|ial)\\b|face(?: shape)? (?:is|looks|reads as) (?:" + en + ")\\b|wajah (?:anda )?(?:yang |berbentuk )?(?:" + id + ")\\b)", "gi");
};

/**
 * True when the text makes no false or unkind claim. How it is worded is left to the AI (2026-12-19). The face may be
 * mentioned only for a piece the styling rules matched to it, and only with the shape the camera estimated.
 */
export function factChecked(text: string, product: Candidate, others: Candidate[], face: { shape?: FaceShape | null; reason?: string } = {}) {
  const raw = text.trim();
  if (facial.test(raw) && !face.reason) return false;
  if (blunt.test(raw)) return false;
  if (faceShapes.some((shape) => shape !== face.shape && shapePhrase(shape).test(raw))) return false;
  if (bareMetal.test(raw)) return false;
  // A ring or bracelet does nothing for a face. "Draws the eye" is fine; "brings out your eyes" is for earrings only.
  if (onHand(product) && facial.test(raw)) return false;
  if (jewelryCategory(product.category) !== "earring" && /\b(?:ears?|your eyes?)\b/i.test(raw)) return false;
  if (/\bsecond[- ](?:best|choice)\b/i.test(raw)) return false;
  // "Your diamond face" names a face shape, not a stone.
  const t = face.shape ? raw.replace(shapePhrase(face.shape), "face") : raw;
  // The gold advice is on the page once; a text about coloring repeats it (2026-12-20).
  if (/\b(?:colou?ring|skin ?tones?|undertones?|warna kulit)\b/i.test(t)) return false;
  // A long face is balanced by width; a text that adds length to it gets the styling backwards.
  if (face.shape === "long" && /lengthen|longer|\b(?:adds?|adding|gives?|giving|creat\w*)\b[^.]{0,25}\blength/i.test(t)) return false;
  if (t.length < 20 || raw.length > 200 || /[\r\n]/.test(t) || /\d/.test(t) || banned.test(t)) return false;
  for (const [metal, pattern] of Object.entries(gold))
    if (metal !== product.goldColor && pattern.test(t)) return false;
  // A stone may be named only when the catalog lists that kind of stone for this piece.
  // "Pearl Ring" may be called a pearl ring: the catalog name counts as listing it.
  const listed = [product.gemstones, product.name].filter(Boolean).join(" ");
  if (stones.test(t) && !(stones.test(listed) && [...t.matchAll(new RegExp(stones, "gi"))].every((m) => listed.toLowerCase().includes(m[0].toLowerCase()))))
    return false;
  const lower = t.toLowerCase();
  return !others.some((o) => o.sku !== product.sku && (lower.includes(o.sku.toLowerCase()) ||
    (o.name.length > 4 && o.name.toLowerCase() !== product.name.toLowerCase() && lower.includes(o.name.toLowerCase()))));
}

const onHand = (p: Candidate) => ["ring", "bracelet"].includes(jewelryCategory(p.category) ?? "");
/** Catalog attributes in everyday words: the model repeats the words it is given (2026-12-19). */
function look(p: Candidate) {
  const size = p.profile === "thin" ? "fine and light" : p.profile === "bold" ? "bold" : null;
  const run = p.direction === "horizontal" ? "wide" : p.direction !== "vertical" ? null
    : !onHand(p) && (p.jewelryType === "drop" || p.jewelryType === "pendant") ? "hangs long, which makes the face look a little longer" : "long and slim";
  return [size, run].filter(Boolean).join(", ") || null;
}

export function explanationBody(
  picks: Pick[],
  palette: PaletteContext | null,
  locale: string,
  settings: ExplanationSettings,
) {
  const language = locale.toLowerCase().startsWith("id") ? "Indonesian" : "English";
  const customer = {
    language,
    /** An estimate from the kiosk camera; the report says so wherever it shows the shape. */
    estimatedFaceShape: palette?.faceShape ? seasonCopy(locale).faceShapes[palette.faceShape] : null,
    faceStyle: palette?.faceShape ? faceStyles[palette.faceShape] : null,
  };
  const pieces = picks.map(({ product: p, reason, faceReason }) => ({
    sku: p.sku, name: p.name, category: p.category, metal: p.goldColor ? p.goldColor + " gold" : null,
    gemstones: p.gemstones ?? null, hasStone: p.hasStone ?? null,
    type: p.jewelryType ?? null, shape: p.shape ?? null, look: look(p), finish: p.finish ?? null,
    wornOn: onHand(p) ? "hand" : "near the face",
    style: p.styleTags, occasions: p.occasionTags,
    visibleColors: (p.visibleColors ?? []).map((c) => ({ part: c.role, color: c.label ?? c.colorFamily ?? c.appearance })),
    suitsFace: !!faceReason && !onHand(p),
    whyChosen: stylingReason(faceReason ? reason.replace(faceReason, "").trim() : reason, locale),
  }));
  const c = aiLimits();
  return {
    model: settings.model,
    max_tokens: Math.min(c.AI_MAX_OUTPUT_TOKENS, 600),
    // Current Claude models take no temperature; with require_parameters a request that sends one finds no provider.
    // They also think first by default, which spent the whole token budget on thinking in testing (2026-12-20).
    ...(settings.model.startsWith("anthropic/") ? { reasoning: { enabled: false } } : { temperature: 0.3 }),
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

/** Every run of six words, for finding a phrase repeated across one customer's texts. */
export function sixWords(text: string) {
  const words = text.toLowerCase().replace(/[^\p{L}\s'-]/gu, " ").split(/\s+/).filter(Boolean);
  return words.slice(5).map((_, i) => words.slice(i, i + 6).join(" "));
}

export function explanationRequest(
  picks: Pick[],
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
      const used = new Set<string>();
      for (const { sku, text } of parsed.data.explanations) {
        const pick = picks.find(({ product }) => product.sku === sku);
        if (!pick || items[sku] || !factChecked(text, pick.product, products, { shape: palette?.faceShape, reason: pick.faceReason })) continue;
        // The customer reads all eight together: a phrase repeated from an earlier text gets the standard sentence instead.
        const phrases = sixWords(text);
        if (phrases.some((phrase) => used.has(phrase))) continue;
        phrases.forEach((phrase) => used.add(phrase));
        items[sku] = text.trim();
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

import type { SkinFeatures } from "./measurement";
import type { Tone } from "./swatches";

/**
 * The 16-season system: each of the four seasons in four variants, following the tint/tone/shade
 * model of seasonal color analysis.
 * - pure: the season's clearest, most saturated colors (Bright Spring, True Summer, True Autumn, Bright Winter);
 * - tint: lightened with white (Light);
 * - tone: softened with gray (Soft);
 * - shade: deepened with black (Deep, or Dark for autumn and winter).
 *
 * The camera places a face on three axes measured from the gray-card-balanced capture summary:
 * - temperature: the skin's CIELAB hue angle (yellower is warmer);
 * - depth: skin, hair (or brow) and iris lightness;
 * - clarity: skin-to-brow, skin-to-hair and skin-to-iris contrast, and skin chroma.
 * The scale constants are starting values from typical skin measurements, not a fitted model. The camera
 * therefore only shortlists seasons; the customer confirms one by comparing drapes (see season-draping.ts).
 */
export const seasonMethod = "season-16-v2";
export const seasonFamilies = ["spring", "summer", "autumn", "winter"] as const;
export type SeasonFamily = (typeof seasonFamilies)[number];
export const seasonVariants = ["pure", "tint", "tone", "shade"] as const;
export type SeasonVariant = (typeof seasonVariants)[number];
export const seasonIds = [
  "bright-spring", "light-spring", "soft-spring", "deep-spring",
  "true-summer", "light-summer", "soft-summer", "deep-summer",
  "true-autumn", "light-autumn", "soft-autumn", "dark-autumn",
  "bright-winter", "light-winter", "soft-winter", "dark-winter",
] as const;
export type SeasonId = (typeof seasonIds)[number];
type Text = { en: string; id: string };
export type SeasonColor = { name: Text; hex: string };
export type Metal = "yellow" | "rose" | "white";
export type Season = {
  id: SeasonId;
  family: SeasonFamily;
  variant: SeasonVariant;
  name: Text;
  description: Text;
  colors: SeasonColor[];
  metal: Metal;
};
/** Temperature (warm +), depth (light +) and clarity (clear +), each roughly −1.5 to 1.5. */
export type SeasonAxes = { temperature: number; depth: number; clarity: number };

const familyBase: Record<SeasonFamily, SeasonAxes> = {
  spring: { temperature: 0.8, depth: 0.5, clarity: 0.5 },
  summer: { temperature: -0.8, depth: 0.5, clarity: -0.5 },
  autumn: { temperature: 0.8, depth: -0.5, clarity: -0.5 },
  winter: { temperature: -0.8, depth: -0.5, clarity: 0.5 },
};
const variantShift: Record<SeasonVariant, Partial<SeasonAxes>> = {
  pure: { clarity: 0.7 }, tint: { depth: 0.7 }, tone: { clarity: -0.7 }, shade: { depth: -0.7 },
};
const c = (hex: string, en: string, id: string): SeasonColor => ({ hex, name: { en, id } });

// Ten colors per season, ordered from the most characteristic.
const table: Record<SeasonId, Omit<Season, "id" | "family" | "variant">> = {
  "bright-spring": {
    name: { en: "Bright Spring", id: "Musim Semi Cerah" },
    description: { en: "Warm and clear. Saturated, sunny colors keep your face bright.",
      id: "Hangat dan jernih. Warna jenuh yang cerah membuat wajah Anda tampak bersinar." },
    metal: "yellow",
    colors: [
      c("#FF5A4E", "Coral red", "Merah koral"), c("#00B3A4", "Lagoon", "Laguna"),
      c("#FFC20E", "Golden yellow", "Kuning keemasan"), c("#2DB34A", "Kelly green", "Hijau daun"),
      c("#FF6F7D", "Coral pink", "Pink koral"), c("#6F7FE8", "Bright periwinkle", "Periwinkle cerah"),
      c("#F2442E", "Poppy", "Merah poppy"), c("#3CC8E0", "Clear aqua", "Biru aqua"),
      c("#273A7A", "Bright navy", "Dongker terang"), c("#FFF6E0", "Ivory", "Gading"),
    ],
  },
  "light-spring": {
    name: { en: "Light Spring", id: "Musim Semi Terang" },
    description: { en: "Warm and light. Fresh pastels with a golden glow suit you best.",
      id: "Hangat dan terang. Warna pastel segar dengan sentuhan keemasan paling cocok untuk Anda." },
    metal: "yellow",
    colors: [
      c("#FFC3A0", "Peach", "Persik"), c("#F7907A", "Light coral", "Koral muda"),
      c("#FFE7A3", "Buttercream", "Krem mentega"), c("#A8E6CF", "Mint", "Hijau mint"),
      c("#8FD9D6", "Seafoam", "Busa laut"), c("#F9A8B5", "Warm pink", "Pink hangat"),
      c("#A9B8F0", "Baby periwinkle", "Periwinkle muda"), c("#D9EC8E", "Pale lime", "Limau muda"),
      c("#D8B48A", "Light camel", "Unta muda"), c("#FFF4DE", "Warm ivory", "Gading hangat"),
    ],
  },
  "soft-spring": {
    name: { en: "Soft Spring", id: "Musim Semi Lembut" },
    description: { en: "Warm and gentle. Softened, slightly grayed warm colors look natural on you.",
      id: "Hangat dan lembut. Warna hangat yang sedikit diredam tampak alami pada Anda." },
    metal: "rose",
    colors: [
      c("#E8A08A", "Muted salmon", "Salem redup"), c("#A8B88F", "Sage", "Hijau sage"),
      c("#D9B060", "Honey", "Madu"), c("#7FB2A8", "Jade mist", "Giok lembut"),
      c("#D98C7A", "Muted coral", "Koral redup"), c("#E3B49A", "Dusty peach", "Persik pudar"),
      c("#CF9A8E", "Warm rose", "Mawar hangat"), c("#9EA6C9", "Soft periwinkle", "Periwinkle redup"),
      c("#C9A27A", "Soft camel", "Unta lembut"), c("#BCAE9C", "Mushroom", "Jamur"),
    ],
  },
  "deep-spring": {
    name: { en: "Deep Spring", id: "Musim Semi Dalam" },
    description: { en: "Warm and rich. Deeper, still lively warm colors give you definition.",
      id: "Hangat dan pekat. Warna hangat yang lebih dalam namun tetap hidup memberi wajah Anda ketegasan." },
    metal: "yellow",
    colors: [
      c("#D6402E", "Tomato red", "Merah tomat"), c("#00796B", "Peacock", "Merak"),
      c("#E59A1C", "Marigold", "Marigold"), c("#1F8A4C", "Warm emerald", "Zamrud hangat"),
      c("#C8553D", "Burnt coral", "Koral bakar"), c("#00838F", "Deep turquoise", "Pirus tua"),
      c("#8C5A2B", "Golden brown", "Cokelat keemasan"), c("#2C3E73", "Warm navy", "Dongker hangat"),
      c("#6F7A2F", "Olive", "Zaitun"), c("#F3E5C8", "Cream", "Krem"),
    ],
  },
  "true-summer": {
    name: { en: "True Summer", id: "Musim Panas Murni" },
    description: { en: "Cool and soft. Blue-based colors of medium depth flatter you.",
      id: "Sejuk dan lembut. Warna berdasar biru dengan kedalaman sedang paling menyanjung Anda." },
    metal: "white",
    colors: [
      c("#C2456E", "Raspberry", "Raspberi"), c("#4A7FC1", "Cool blue", "Biru sejuk"),
      c("#E07A9E", "Rose pink", "Pink mawar"), c("#9C8AD0", "Lavender", "Lavender"),
      c("#2F6F68", "Spruce", "Hijau cemara"), c("#C0394B", "Blue red", "Merah kebiruan"),
      c("#8A4F7D", "Plum", "Plum"), c("#9CC3E6", "Powder blue", "Biru bedak"),
      c("#344E7A", "Soft navy", "Dongker lembut"), c("#F4F4F2", "Soft white", "Putih lembut"),
    ],
  },
  "light-summer": {
    name: { en: "Light Summer", id: "Musim Panas Terang" },
    description: { en: "Cool and light. Airy pastels with a blue undertone keep you fresh.",
      id: "Sejuk dan terang. Pastel ringan berdasar biru membuat wajah Anda tampak segar." },
    metal: "white",
    colors: [
      c("#F4C2D0", "Powder pink", "Pink bedak"), c("#B5D3EE", "Baby blue", "Biru bayi"),
      c("#C9C0E8", "Light lavender", "Lavender muda"), c("#B8E2D8", "Cool mint", "Mint sejuk"),
      c("#E8A6B8", "Soft rose", "Mawar lembut"), c("#A3B2E3", "Periwinkle", "Periwinkle"),
      c("#D7B8D9", "Soft lilac", "Lila lembut"), c("#A6D9DE", "Light aqua", "Aqua muda"),
      c("#7C8DB0", "Dusty blue", "Biru pudar"), c("#C8CCD2", "Dove gray", "Abu merpati"),
    ],
  },
  "soft-summer": {
    name: { en: "Soft Summer", id: "Musim Panas Lembut" },
    description: { en: "Cool and muted. Smoky, grayed colors blend gently with your coloring.",
      id: "Sejuk dan redup. Warna berkabut yang keabu-abuan menyatu lembut dengan warna alami Anda." },
    metal: "rose",
    colors: [
      c("#C49AA0", "Dusty rose", "Mawar pudar"), c("#7088A3", "Slate blue", "Biru batu"),
      c("#94A69A", "Cool sage", "Sage sejuk"), c("#A88AA0", "Mauve", "Mauve"),
      c("#6F9A9A", "Soft teal", "Toska lembut"), c("#876B83", "Soft plum", "Plum lembut"),
      c("#5F7A99", "Denim", "Denim"), c("#A58A88", "Rose taupe", "Taupe mawar"),
      c("#8E918F", "Pewter", "Timah"), c("#D8D2CA", "Oyster", "Tiram"),
    ],
  },
  "deep-summer": {
    name: { en: "Deep Summer", id: "Musim Panas Dalam" },
    description: { en: "Cool and deeper. Rich but soft blue-based colors give you depth without harshness.",
      id: "Sejuk dan lebih dalam. Warna berdasar biru yang pekat namun lembut memberi kedalaman tanpa terlihat keras." },
    metal: "white",
    colors: [
      c("#8E2F53", "Deep raspberry", "Raspberi tua"), c("#1F5A5C", "Blue spruce", "Cemara biru"),
      c("#2E3F5C", "Slate navy", "Dongker batu"), c("#6B3E66", "Mulberry", "Murbei"),
      c("#7A2B3F", "Cool burgundy", "Burgundi sejuk"), c("#4A6688", "Steel blue", "Biru baja"),
      c("#9B3B5E", "Berry", "Beri"), c("#4E7C6E", "Cool green", "Hijau sejuk"),
      c("#7E5A5F", "Rose brown", "Cokelat mawar"), c("#9097A0", "Cool gray", "Abu sejuk"),
    ],
  },
  "true-autumn": {
    name: { en: "True Autumn", id: "Musim Gugur Murni" },
    description: { en: "Warm and earthy. Rich spice and forest colors bring out your warmth.",
      id: "Hangat dan bersahaja. Warna rempah dan hutan yang kaya menonjolkan kehangatan Anda." },
    metal: "yellow",
    colors: [
      c("#B7472A", "Rust", "Karat"), c("#D9762B", "Pumpkin", "Labu"),
      c("#D9A31E", "Mustard", "Mustar"), c("#2F5D3A", "Forest green", "Hijau hutan"),
      c("#1F6F6B", "Warm teal", "Toska hangat"), c("#C0643F", "Terracotta", "Terakota"),
      c("#7A7A2A", "Bronze olive", "Zaitun perunggu"), c("#B98A57", "Camel", "Unta"),
      c("#5A3A22", "Chocolate", "Cokelat"), c("#EFE2C4", "Oat", "Gandum"),
    ],
  },
  "light-autumn": {
    name: { en: "Light Autumn", id: "Musim Gugur Terang" },
    description: { en: "Warm and light-muted. Sunlit earth tones and soft warm pastels suit you.",
      id: "Hangat, terang, dan agak redup. Warna tanah yang tersinari matahari dan pastel hangat cocok untuk Anda." },
    metal: "yellow",
    colors: [
      c("#E8A87C", "Apricot", "Aprikot"), c("#A9B58A", "Fern", "Pakis"),
      c("#D99A7A", "Light terracotta", "Terakota muda"), c("#DDBB86", "Honey beige", "Krem madu"),
      c("#8DB3A6", "Celadon", "Seladon"), c("#E59A82", "Salmon", "Salem"),
      c("#F0C4A2", "Soft peach", "Persik lembut"), c("#BFAE80", "Warm khaki", "Khaki hangat"),
      c("#D9C29A", "Warm sand", "Pasir hangat"), c("#F4E6C6", "Buttermilk", "Susu mentega"),
    ],
  },
  "soft-autumn": {
    name: { en: "Soft Autumn", id: "Musim Gugur Lembut" },
    description: { en: "Warm and muted. Gentle, earthy colors harmonize with your coloring.",
      id: "Hangat dan redup. Warna tanah yang lembut selaras dengan warna alami Anda." },
    metal: "rose",
    colors: [
      c("#8F9168", "Olive sage", "Sage zaitun"), c("#B07A5E", "Muted terracotta", "Terakota redup"),
      c("#5F8B83", "Eucalyptus", "Kayu putih"), c("#C68A74", "Dusty coral", "Koral pudar"),
      c("#C2A465", "Soft gold", "Emas lembut"), c("#7D7F55", "Moss", "Lumut"),
      c("#B3785F", "Salmon brown", "Cokelat salem"), c("#B0916C", "Muted camel", "Unta redup"),
      c("#9C8875", "Warm taupe", "Taupe hangat"), c("#D9CDB6", "Oatmeal", "Oat"),
    ],
  },
  "dark-autumn": {
    name: { en: "Dark Autumn", id: "Musim Gugur Gelap" },
    description: { en: "Warm and deep. Dark, rich earth and jewel colors frame your face.",
      id: "Hangat dan dalam. Warna tanah dan permata yang gelap dan kaya membingkai wajah Anda." },
    metal: "yellow",
    colors: [
      c("#8C3A1F", "Deep rust", "Karat tua"), c("#233F2C", "Dark forest", "Hutan gelap"),
      c("#1C4F4C", "Deep teal", "Toska tua"), c("#6E2A22", "Mahogany", "Mahoni"),
      c("#B0841C", "Deep mustard", "Mustar tua"), c("#A8501E", "Burnt orange", "Jingga bakar"),
      c("#5A2F3A", "Warm aubergine", "Terong hangat"), c("#8A5A2B", "Bronze", "Perunggu"),
      c("#4E2E1D", "Espresso", "Espreso"), c("#EDE0C4", "Warm cream", "Krem hangat"),
    ],
  },
  "bright-winter": {
    name: { en: "Bright Winter", id: "Musim Dingin Cerah" },
    description: { en: "Cool and vivid. Pure, high-contrast jewel colors make you shine.",
      id: "Sejuk dan cerah. Warna permata murni yang kontras membuat Anda bersinar." },
    metal: "white",
    colors: [
      c("#D7193D", "True red", "Merah murni"), c("#D1197E", "Fuchsia", "Fuksia"),
      c("#2546C9", "Royal blue", "Biru kerajaan"), c("#009B6F", "Emerald", "Zamrud"),
      c("#7B2FBE", "Bright violet", "Ungu cerah"), c("#00A3B4", "Cool turquoise", "Pirus sejuk"),
      c("#F7D2E3", "Icy pink", "Pink es"), c("#F4F08A", "Icy lemon", "Lemon es"),
      c("#111111", "Black", "Hitam"), c("#FFFFFF", "Pure white", "Putih murni"),
    ],
  },
  "light-winter": {
    name: { en: "Light Winter", id: "Musim Dingin Terang" },
    description: { en: "Cool and light but clear. Icy colors and crisp brights suit you.",
      id: "Sejuk, terang, dan jernih. Warna es dan warna cerah yang segar cocok untuk Anda." },
    metal: "white",
    colors: [
      c("#E26A92", "Cool rose", "Mawar sejuk"), c("#7FB3E8", "Sky blue", "Biru langit"),
      c("#CDE3F7", "Icy blue", "Biru es"), c("#E886B8", "Light fuchsia", "Fuksia muda"),
      c("#6F8FE0", "Soft cobalt", "Kobalt lembut"), c("#A88BE0", "Light violet", "Ungu muda"),
      c("#8FD4E0", "Cool aqua", "Aqua sejuk"), c("#F6D4E2", "Ice blush", "Rona es"),
      c("#CFF0E4", "Icy mint", "Mint es"), c("#BFC3CA", "Silver gray", "Abu perak"),
    ],
  },
  "soft-winter": {
    name: { en: "Soft Winter", id: "Musim Dingin Lembut" },
    description: { en: "Cool and deep, with softer contrast. Berry and slate colors suit you better than stark black.",
      id: "Sejuk dan dalam dengan kontras lebih lembut. Warna beri dan batu lebih cocok daripada hitam pekat." },
    metal: "white",
    colors: [
      c("#9C3D61", "Cool berry", "Beri sejuk"), c("#3E6B73", "Slate teal", "Toska batu"),
      c("#6F4D72", "Cool plum", "Plum sejuk"), c("#B05A86", "Dusty fuchsia", "Fuksia pudar"),
      c("#34465F", "Steel navy", "Dongker baja"), c("#2F5B52", "Cool pine", "Pinus sejuk"),
      c("#7C2E45", "Garnet", "Garnet"), c("#6E7F94", "Blue gray", "Abu kebiruan"),
      c("#9E8590", "Rose gray", "Abu mawar"), c("#3C3F45", "Graphite", "Grafit"),
    ],
  },
  "dark-winter": {
    name: { en: "Dark Winter", id: "Musim Dingin Gelap" },
    description: { en: "Cool and deep. Dark jewel tones and crisp contrast suit you.",
      id: "Sejuk dan dalam. Warna permata gelap dan kontras tegas cocok untuk Anda." },
    metal: "white",
    colors: [
      c("#5E0F25", "Black cherry", "Ceri hitam"), c("#0B5D45", "Deep emerald", "Zamrud tua"),
      c("#1B2445", "Navy", "Biru dongker"), c("#4A1E47", "Deep plum", "Plum tua"),
      c("#A3122F", "Deep red", "Merah tua"), c("#1D3F8F", "Sapphire", "Safir"),
      c("#0E4A55", "Midnight teal", "Toska malam"), c("#4B2A7B", "Royal purple", "Ungu kerajaan"),
      c("#2B2D33", "Charcoal", "Arang"), c("#F2F4F7", "Icy white", "Putih es"),
    ],
  },
};

const variantOf: Record<SeasonId, SeasonVariant> = Object.fromEntries(seasonIds.map((id, i) =>
  [id, seasonVariants[i % 4]])) as Record<SeasonId, SeasonVariant>;
const familyOf = (id: SeasonId) => seasonFamilies[Math.floor(seasonIds.indexOf(id) / 4)];

export function seasonFor(id: SeasonId): Season {
  return { id, family: familyOf(id), variant: variantOf[id], ...table[id] };
}
export const isSeason = (value: unknown): value is SeasonId => seasonIds.includes(value as SeasonId);

export function prototype(id: SeasonId): SeasonAxes {
  const base = familyBase[familyOf(id)];
  const shift = variantShift[variantOf[id]];
  return {
    temperature: base.temperature + (shift.temperature ?? 0),
    depth: base.depth + (shift.depth ?? 0),
    clarity: base.clarity + (shift.clarity ?? 0),
  };
}

/** Colors from the opposite season family, which tend to look harsh or draining. */
const avoid: Record<SeasonFamily, SeasonColor[]> = {
  spring: [c("#111111", "Black", "Hitam"), c("#3C3F45", "Charcoal", "Arang"),
    c("#A88AA0", "Dusty mauve", "Mauve pudar"), c("#7A1530", "Cool burgundy", "Burgundi sejuk")],
  summer: [c("#E8731C", "Orange", "Jingga"), c("#D9A31E", "Mustard", "Mustar"),
    c("#B7472A", "Rust", "Karat"), c("#111111", "Black", "Hitam")],
  autumn: [c("#F6D4E2", "Icy pink", "Pink es"), c("#D1197E", "Fuchsia", "Fuksia"),
    c("#2546C9", "Royal blue", "Biru kerajaan"), c("#FFFFFF", "Pure white", "Putih murni")],
  winter: [c("#FFC3A0", "Peach", "Persik"), c("#D9A31E", "Mustard", "Mustar"),
    c("#B98A57", "Camel", "Unta"), c("#E8731C", "Orange", "Jingga")],
};
export const avoidColors = (id: SeasonId) => avoid[familyOf(id)];

/** Library tone groups used for downstream jewelry ranking: the variant's tone, then the family's clarity or depth. */
const variantTone: Record<SeasonVariant, Tone> = { pure: "vivid", tint: "pale", tone: "dull", shade: "dark" };
const familyTones: Record<SeasonFamily, [Tone, Tone]> = {
  spring: ["vivid", "pale"], summer: ["dull", "pale"], autumn: ["dull", "dark"], winter: ["vivid", "dark"],
};
export function seasonTones(id: SeasonId): [Tone, Tone] {
  const first = variantTone[variantOf[id]];
  const [clarity, depth] = familyTones[familyOf(id)];
  return [first, clarity !== first ? clarity : depth];
}

const clamp = (value: number) => Math.max(-1.5, Math.min(1.5, value));
/**
 * The capture values the season is derived from. `hair` and `eyes` are CIELAB lightness values and are
 * optional: a head covering, glasses or a closed eye leaves them unmeasured.
 */
export type SeasonInput = { skin: SkinFeatures; contrast: number; hair?: number | null; eyes?: number | null };
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
export function seasonAxes({ skin, contrast, hair, eyes }: SeasonInput): SeasonAxes {
  // Brow lightness recovered from the skin-to-brow contrast, |skin − brow| / (skin + brow), brows darker.
  const brow = skin.lightness * (1 - contrast) / (1 + contrast);
  const feature = typeof hair === "number" ? hair : brow;
  const skinDepth = (skin.lightness - 60) / 10, featureDepth = (feature - 35) / 12;
  const depth = typeof eyes === "number"
    ? 0.6 * skinDepth + 0.2 * featureDepth + 0.2 * (eyes - 30) / 10
    : 0.7 * skinDepth + 0.3 * featureDepth;
  // Each contrast is centered on its own typical value, so measuring more features does not shift clarity.
  const contrasts = [(contrast - 0.24) / 0.1];
  if (typeof hair === "number") contrasts.push((pairContrast(skin.lightness, hair) - 0.4) / 0.12);
  if (typeof eyes === "number") contrasts.push((pairContrast(skin.lightness, eyes) - 0.35) / 0.12);
  return {
    temperature: clamp((skin.hue - 57) / 7),
    depth: clamp(depth),
    clarity: clamp(0.6 * mean(contrasts) + 0.4 * (skin.chroma - 20) / 6),
  };
}
const pairContrast = (a: number, b: number) => Math.abs(a - b) / Math.max(1, a + b);
export type SeasonResult = {
  season: SeasonId;
  axes: SeasonAxes;
  /** The three nearest seasons with their distances, nearest first. */
  ranked: { season: SeasonId; distance: number }[];
  /** "clear" when the nearest season is well ahead of the next. */
  confidence: "clear" | "close";
};
/** Every season with its distance from the axes, nearest first. */
export function seasonDistances(axes: SeasonAxes) {
  return seasonIds.map((season) => {
    const p = prototype(season);
    return { season, distance: Math.hypot(axes.temperature - p.temperature, axes.depth - p.depth, axes.clarity - p.clarity) };
  }).sort((a, b) => a.distance - b.distance || seasonIds.indexOf(a.season) - seasonIds.indexOf(b.season));
}
/** Warm seasons; summer and winter are cool. */
export const isWarm = (id: SeasonId) => ["spring", "autumn"].includes(familyOf(id));
export function classifySeason(input: SeasonInput): SeasonResult | null {
  const axes = seasonAxes(input);
  if (!Object.values(axes).every(Number.isFinite)) return null;
  const ranked = seasonDistances(axes).slice(0, 3);
  return {
    season: ranked[0].season, axes, ranked,
    confidence: ranked[1].distance - ranked[0].distance >= 0.15 ? "clear" : "close",
  };
}

/**
 * All three golds for a season, best first. Rose gold sits between the warm yellow and the cool white,
 * so it is second unless it is the best; a rose-gold season's warmth decides between yellow and white.
 */
/** How well a gold color goes with the season: its best gold, its second best, or neither. */
export function metalMatch(season: string | null | undefined, gold: string | null | undefined) {
  if (!isSeason(season)) return null;
  const place = metalOrder(season).findIndex((metal) => metal === gold);
  return place === 0 ? "best" as const : place === 1 ? "second" as const : null;
}
export function metalOrder(id: SeasonId): Metal[] {
  const season = seasonFor(id);
  const warm = season.family === "spring" || season.family === "autumn";
  if (season.metal === "rose") return warm ? ["rose", "yellow", "white"] : ["rose", "white", "yellow"];
  return season.metal === "yellow" ? ["yellow", "rose", "white"] : ["white", "rose", "yellow"];
}

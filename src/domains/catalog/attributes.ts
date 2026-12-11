/**
 * Standard product attribute values. Each list stores a stable English key and shows an Indonesian label to
 * staff. Products record only what can be seen or checked on the piece; compatibility with a customer's color
 * season is decided by the recommendation engine (see recommendations/style-fit.ts), never entered by staff.
 */
type Options<K extends string> = readonly { value: K; label: string }[];
const options = <K extends string>(list: Options<K>) => list;
export const values = <K extends string>(list: Options<K>) => list.map(({ value }) => value) as [K, ...K[]];
export const labelOf = (list: Options<string>, value: string | null | undefined) =>
  list.find((item) => item.value === value)?.label ?? value ?? "";

export const categoryOptions = options([
  { value: "earring", label: "Anting" },
  { value: "necklace", label: "Kalung" },
  { value: "ring", label: "Cincin" },
  { value: "bracelet", label: "Gelang" },
] as const);

/** Jenis: how the piece is worn. `categories` limits the choice in the form. */
export const typeOptions = [
  { value: "drop", label: "Gantung", categories: ["earring"] },
  { value: "hoop", label: "Lingkaran", categories: ["earring"] },
  { value: "stud", label: "Tusuk", categories: ["earring"] },
  { value: "pendant", label: "Liontin", categories: ["necklace"] },
  { value: "chain", label: "Rantai", categories: ["necklace", "bracelet"] },
  { value: "stone-chain", label: "Rantai batu", categories: ["necklace", "bracelet"] },
  { value: "collar", label: "Kalung kaku", categories: ["necklace"] },
  { value: "bangle", label: "Gelang kaku", categories: ["bracelet"] },
  { value: "band", label: "Cincin polos", categories: ["ring"] },
  { value: "stone-ring", label: "Cincin batu", categories: ["ring"] },
] as const;

export const goldColorOptions = options([
  { value: "yellow", label: "Emas kuning" },
  { value: "white", label: "Emas putih" },
  { value: "rose", label: "Emas rose" },
  { value: "mixed", label: "Campuran" },
] as const);

export const shapeOptions = options([
  { value: "straight", label: "Lurus" },
  { value: "teardrop", label: "Tetes air" },
  { value: "oval", label: "Oval" },
  { value: "round", label: "Bulat" },
  { value: "circle", label: "Lingkaran" },
  { value: "square", label: "Persegi" },
  { value: "rectangle", label: "Persegi panjang" },
  { value: "heart", label: "Hati" },
  { value: "flower", label: "Bunga" },
  { value: "v", label: "Huruf V" },
  { value: "link", label: "Mata rantai" },
  { value: "beads", label: "Butiran" },
  { value: "other", label: "Lainnya" },
] as const);

/** Tampilan: how much the piece shows. */
export const profileOptions = options([
  { value: "thin", label: "Tipis" },
  { value: "medium", label: "Sedang" },
  { value: "bold", label: "Tebal" },
] as const);

/** Arah bentuk: the line the piece makes. */
export const directionOptions = options([
  { value: "vertical", label: "Memanjang" },
  { value: "balanced", label: "Seimbang" },
  { value: "horizontal", label: "Melebar" },
] as const);

export const finishOptions = options([
  { value: "polished", label: "Mengilap" },
  { value: "matte", label: "Doff" },
  { value: "textured", label: "Bertekstur" },
  { value: "mixed", label: "Campuran" },
] as const);

export const stoneColorOptions = options([
  { value: "clear", label: "Bening" },
  { value: "white", label: "Putih" },
  { value: "pink", label: "Merah muda" },
  { value: "red", label: "Merah" },
  { value: "blue", label: "Biru" },
  { value: "green", label: "Hijau" },
  { value: "black", label: "Hitam" },
  { value: "multi", label: "Warna-warni" },
] as const);

export const materialOptions = options([
  { value: "gold", label: "Emas" },
  { value: "gold-plated", label: "Lapis emas" },
  { value: "silver", label: "Perak" },
  { value: "other", label: "Lainnya" },
] as const);

/** Kesan: the impression the piece gives. Stored in styleTags. */
export const styleOptions = options([
  { value: "simple", label: "Simpel" },
  { value: "graceful", label: "Anggun" },
  { value: "modern", label: "Modern" },
  { value: "elegant", label: "Elegan" },
  { value: "classic", label: "Klasik" },
  { value: "feminine", label: "Feminin" },
  { value: "luxurious", label: "Mewah" },
  { value: "sweet", label: "Manis" },
] as const);

/** Acara: where the piece suits. Stored in occasionTags. */
export const occasionOptions = options([
  { value: "daily", label: "Sehari-hari" },
  { value: "work", label: "Kerja" },
  { value: "formal", label: "Formal" },
  { value: "semi-formal", label: "Semi-formal" },
  { value: "party", label: "Pesta" },
  { value: "wedding", label: "Pernikahan" },
  { value: "date", label: "Kencan" },
] as const);

/** Common gold purities, offered as suggestions; any value can be entered. */
export const puritySuggestions = ["375 (9K)", "420 (10K)", "585 (14K)", "700 (17K)", "750 (18K)", "875 (21K)", "916 (22K)", "999 (24K)"];

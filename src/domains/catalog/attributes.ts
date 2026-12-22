/**
 * Standard product attribute values. Each list stores a stable English key and shows an English label to
 * staff. Products record only what can be seen or checked on the piece; compatibility with a customer's color
 * season is decided by the recommendation engine (see recommendations/style-fit.ts), never entered by staff.
 */
type Options<K extends string> = readonly { value: K; label: string }[];
const options = <K extends string>(list: Options<K>) => list;
export const values = <K extends string>(list: Options<K>) => list.map(({ value }) => value) as [K, ...K[]];
export const labelOf = (list: Options<string>, value: string | null | undefined) =>
  list.find((item) => item.value === value)?.label ?? value ?? "";

export const categoryOptions = options([
  { value: "earring", label: "Earrings" },
  { value: "necklace", label: "Necklace" },
  { value: "ring", label: "Ring" },
  { value: "bracelet", label: "Bracelet" },
] as const);

/** Type: how the piece is worn. `categories` limits the choice in the form. */
export const typeOptions = [
  { value: "drop", label: "Drop", categories: ["earring"] },
  { value: "hoop", label: "Hoop", categories: ["earring"] },
  { value: "stud", label: "Stud", categories: ["earring"] },
  { value: "pendant", label: "Pendant", categories: ["necklace"] },
  { value: "chain", label: "Chain", categories: ["necklace", "bracelet"] },
  { value: "stone-chain", label: "Stone chain", categories: ["necklace", "bracelet"] },
  { value: "collar", label: "Collar", categories: ["necklace"] },
  { value: "bangle", label: "Bangle", categories: ["bracelet"] },
  { value: "band", label: "Plain band", categories: ["ring"] },
  { value: "stone-ring", label: "Stone ring", categories: ["ring"] },
] as const;

export const goldColorOptions = options([
  { value: "yellow", label: "Yellow gold" },
  { value: "white", label: "White gold" },
  { value: "rose", label: "Rose gold" },
  { value: "mixed", label: "Mixed" },
] as const);

export const shapeOptions = options([
  { value: "straight", label: "Straight" },
  { value: "teardrop", label: "Teardrop" },
  { value: "oval", label: "Oval" },
  { value: "round", label: "Round" },
  { value: "circle", label: "Circle" },
  { value: "square", label: "Square" },
  { value: "rectangle", label: "Rectangle" },
  { value: "heart", label: "Heart" },
  { value: "flower", label: "Flower" },
  { value: "v", label: "V shape" },
  { value: "link", label: "Link" },
  { value: "beads", label: "Beads" },
  { value: "marquise", label: "Marquise" },
  { value: "triangle", label: "Triangle" },
  { value: "wave", label: "Wave" },
  { value: "leaf", label: "Leaf" },
  { value: "fan", label: "Fan" },
  { value: "other", label: "Other" },
] as const);

/**
 * Suits these faces: the face shapes a piece is styled for, as the supplier's styling guide sets them. When set,
 * this decides the piece's face fit for every category; when empty, earrings and necklaces are judged from their
 * line and shape (recommendations/face-fit.ts). The camera estimates all seven (face-shape-v2).
 */
export const faceShapeOptions = options([
  { value: "oval", label: "Oval" },
  { value: "round", label: "Round" },
  { value: "square", label: "Square" },
  { value: "heart", label: "Heart" },
  { value: "long", label: "Long" },
  { value: "diamond", label: "Diamond" },
  { value: "pear", label: "Triangle" },
] as const);

/** Profile: how much the piece shows. */
export const profileOptions = options([
  { value: "thin", label: "Thin" },
  { value: "medium", label: "Medium" },
  { value: "bold", label: "Bold" },
] as const);

/** Line direction: the line the piece makes. */
export const directionOptions = options([
  { value: "vertical", label: "Vertical" },
  { value: "balanced", label: "Balanced" },
  { value: "horizontal", label: "Horizontal" },
] as const);

export const finishOptions = options([
  { value: "polished", label: "Polished" },
  { value: "matte", label: "Matte" },
  { value: "textured", label: "Textured" },
  { value: "mixed", label: "Mixed" },
] as const);

export const stoneColorOptions = options([
  { value: "clear", label: "Clear" },
  { value: "white", label: "White" },
  { value: "pink", label: "Pink" },
  { value: "red", label: "Red" },
  { value: "blue", label: "Blue" },
  { value: "green", label: "Green" },
  { value: "black", label: "Black" },
  { value: "multi", label: "Multicolor" },
] as const);

export const materialOptions = options([
  { value: "gold", label: "Gold" },
  { value: "gold-plated", label: "Gold-plated" },
  { value: "silver", label: "Silver" },
  { value: "other", label: "Other" },
] as const);

/** Style: the impression the piece gives. Stored in styleTags. */
export const styleOptions = options([
  { value: "simple", label: "Simple" },
  { value: "graceful", label: "Graceful" },
  { value: "modern", label: "Modern" },
  { value: "elegant", label: "Elegant" },
  { value: "classic", label: "Classic" },
  { value: "feminine", label: "Feminine" },
  { value: "luxurious", label: "Luxurious" },
  { value: "sweet", label: "Sweet" },
] as const);

/** Occasion: where the piece suits. Stored in occasionTags. */
export const occasionOptions = options([
  { value: "daily", label: "Daily" },
  { value: "work", label: "Work" },
  { value: "formal", label: "Formal" },
  { value: "semi-formal", label: "Semi-formal" },
  { value: "party", label: "Party" },
  { value: "wedding", label: "Wedding" },
  { value: "date", label: "Date" },
] as const);

/** Common gold purities, offered as suggestions; any value can be entered. */
export const puritySuggestions = ["375 (9K)", "420 (10K)", "585 (14K)", "700 (17K)", "750 (18K)", "875 (21K)", "916 (22K)", "999 (24K)"];

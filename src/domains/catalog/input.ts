import { z } from "zod";
import { hueFamilies } from "../color-analysis/swatches";
import { visibleColorsInput } from "./visible-colors";
import {
  directionOptions, faceShapeOptions, finishOptions, materialOptions, profileOptions, shapeOptions, stoneColorOptions, typeOptions, values,
} from "./attributes";
const label = z.string().trim().min(1).max(90);
export const tag = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .transform((v) => v.toLowerCase());
const tags = z
  .array(tag)
  .max(16)
  .default([])
  .transform((v) => [...new Set(v)].sort());
export const price = z.string().regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/);
export const productInput = z
  .object({
    sku: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/),
    barcode: z.string().trim().regex(/^[A-Za-z0-9._-]{1,64}$/).optional(),
    name: label,
    brand: label,
    manufacturer: label.optional(),
    category: tag,
    goldColor: tag,
    purity: tag.optional(),
    collection: label.optional(),
    jewelryType: z.enum(values(typeOptions)).optional(),
    shape: z.enum(values(shapeOptions)).optional(),
    profile: z.enum(values(profileOptions)).optional(),
    direction: z.enum(values(directionOptions)).optional(),
    faceShapes: z.array(z.enum(values(faceShapeOptions))).max(7).default([]).transform((v) => [...new Set(v)].sort()),
    hasStone: z.boolean().optional(),
    stoneColor: z.enum(values(stoneColorOptions)).optional(),
    finish: z.enum(values(finishOptions)).optional(),
    material: z.enum(values(materialOptions)).optional(),
    size: z.string().trim().min(1).max(60).optional(),
    lengthMm: z.string().regex(/^\d{1,5}(?:\.\d{1,2})?$/).optional(),
    widthMm: z.string().regex(/^\d{1,5}(?:\.\d{1,2})?$/).optional(),
    productUrl: z.url({ protocol: /^https?$/ }).max(500).optional(),
    weightGrams: z
      .string()
      .regex(/^\d{1,7}(?:\.\d{1,3})?$/)
      .optional(),
    gemstones: z.string().trim().max(250).optional(),
    visibleColors: visibleColorsInput.optional(),
    styleTags: tags,
    occasionTags: tags,
    /** Store price and stock. A product without a price is listed but not recommended in this store. */
    price: price.optional(),
    onHand: z.number().int().min(0).max(1000000).optional(),
    displayLocation: z.string().trim().max(100).optional(),
    photoPath: z
      .string()
      .max(250)
      .regex(/^[a-zA-Z0-9_./-]+$/)
      .optional(),
  })
  .strict();
export type ProductInput = z.output<typeof productInput>;
export const preferenceInput = z
  .object({
    category: tag.optional(),
    minBudget: price.optional(),
    maxBudget: price.optional(),
    colorPreference: z.enum(["warm", "cool", "neutral", "skip"]).optional(),
    useColorProfile: z.boolean().optional(),
    selectedSwatchVersion: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(),
    selectedSwatchIds: z.array(z.string().regex(/^[a-z0-9-]{1,64}$/)).max(6)
      .transform((ids) => [...new Set(ids)].sort()).optional(),
    removedSwatchIds: z.array(z.string().regex(/^[a-z0-9-]{1,64}$/)).max(64)
      .transform((ids) => [...new Set(ids)].sort()).optional(),
    accentFamily: z.enum(hueFamilies).optional(),
    requiredGold: tag.optional(),
    requiredPurity: tag.optional(),
    requiredBrand: label.optional(),
    style: tag.optional(),
    occasion: tag.optional(),
    preferredGold: tag.optional(),
  })
  .strict()
  .refine(
    (input) =>
      input.minBudget === undefined ||
      input.maxBudget === undefined ||
      Number(input.minBudget) <= Number(input.maxBudget),
    { path: ["maxBudget"], message: "Maximum must be at least the minimum" },
  )
  .transform((input) => ({
    ...input,
    ...(input.minBudget === undefined
      ? {}
      : { minBudget: Number(input.minBudget).toFixed(2) }),
    ...(input.maxBudget === undefined
      ? {}
      : { maxBudget: Number(input.maxBudget).toFixed(2) }),
  }));
export type Preferences = z.output<typeof preferenceInput>;
export const weightSchema = z
  .object({
    style: z.number().min(0).max(10).default(3),
    occasion: z.number().min(0).max(10).default(2),
    gold: z.number().min(0).max(10).default(3),
    budget: z.number().min(0).max(10).default(1),
    color: z.number().min(0).max(10).default(1),
    /** Style fit between the product's attributes and the confirmed color season (style-fit.ts). */
    season: z.number().min(0).max(10).default(2),
    /** How earrings and necklaces balance the camera's estimated face shape (face-fit.ts). */
    face: z.number().min(0).max(10).default(2),
    diversity: z.number().min(0).max(10).default(1),
  })
  .strict();
export const weights = weightSchema.parse({});
export type Weights = typeof weights;

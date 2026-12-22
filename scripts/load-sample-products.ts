/**
 * Loads the Sinar Fajar sample products (prisma/sample-products) into the client organization's catalog:
 * uploads each photo to the product-photos bucket and creates the product with its attributes.
 *
 *   npm run catalog:samples
 *   npm run catalog:samples -- prisma/sample-products/face-sets   (the face-shape styling sets)
 *
 * Products that already exist (same code) are left untouched, so staff edits are never overwritten.
 * No price or stock is created: staff enter them per store, after which the product can be recommended.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import { productInput } from "../src/domains/catalog/input";

const root = path.resolve(process.argv[2] ?? "prisma/sample-products");
const data = JSON.parse(readFileSync(path.join(root, "products.json"), "utf8")) as {
  brand: string;
  products: (Record<string, unknown> & { sku: string; name: string; photo: string })[];
};
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_STORAGE_KEY ?? process.env.SUPABASE_SECRET_KEY;
const slug = process.env.CLIENT_SLUG ?? "sinar-fajar";
if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_STORAGE_KEY (or SUPABASE_SECRET_KEY) must be set");
const storage = createClient(url, key, { auth: { persistSession: false } }).storage.from("product-photos");
const db = new PrismaClient();

async function main() {
  const organization = await db.organization.findUnique({ where: { slug }, select: { id: true } });
  if (!organization) throw new Error(`Organization "${slug}" not found`);
  const organizationId = organization.id;
  const brandKey = { organizationId, name: data.brand };
  const brand = await db.brand.upsert({ where: { organizationId_name: brandKey }, create: brandKey, update: {} });
  let created = 0, kept = 0;
  for (const { photo, ...record } of data.products) {
    const { source: _source, ...entry } = record; // eslint-disable-line @typescript-eslint/no-unused-vars
    // The same validation staff input goes through, without store price and stock.
    const input = productInput.parse({ ...entry, brand: data.brand });
    const existing = await db.product.findUnique({ where: { organizationId_sku: { organizationId, sku: input.sku } } });
    if (existing) { kept++; continue; }
    const extension = path.extname(photo).slice(1).toLowerCase();
    const storagePath = `${organizationId}/samples/${input.sku}.${extension}`;
    const contentType = extension === "webp" ? "image/webp" : "image/png";
    const { error } = await storage.upload(storagePath, readFileSync(path.join(root, photo)), { contentType, upsert: true });
    if (error) throw new Error(`Photo upload failed for ${input.sku}: ${error.message}`);
    await db.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          organizationId, brandId: brand.id, sku: input.sku, name: input.name, category: input.category,
          goldColor: input.goldColor, collection: input.collection ?? null, faceShapes: input.faceShapes, jewelryType: input.jewelryType ?? null, shape: input.shape ?? null,
          profile: input.profile ?? null, direction: input.direction ?? null, hasStone: input.hasStone ?? null,
          stoneColor: input.stoneColor ?? null, finish: input.finish ?? null,
          styleTags: input.styleTags, occasionTags: input.occasionTags,
        },
      });
      await tx.productImage.create({ data: { organizationId, productId: product.id, storagePath, alt: input.name } });
    });
    created++;
  }
  console.log(`Sample products: ${created} created, ${kept} already present (left unchanged).`);
}

main().finally(() => db.$disconnect());

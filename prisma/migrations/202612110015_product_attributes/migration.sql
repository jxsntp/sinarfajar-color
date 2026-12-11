-- Product styling attributes and optional physical specifications, kept on the product row.
-- Additive: every new column is nullable, and purity becomes optional because it is not always known.
ALTER TABLE "Product"
  ADD COLUMN "collection" TEXT,
  ADD COLUMN "jewelryType" TEXT,
  ADD COLUMN "shape" TEXT,
  ADD COLUMN "profile" TEXT,
  ADD COLUMN "direction" TEXT,
  ADD COLUMN "hasStone" BOOLEAN,
  ADD COLUMN "stoneColor" TEXT,
  ADD COLUMN "finish" TEXT,
  ADD COLUMN "material" TEXT,
  ADD COLUMN "size" TEXT,
  ADD COLUMN "lengthMm" DECIMAL(8,2),
  ADD COLUMN "widthMm" DECIMAL(8,2),
  ADD COLUMN "productUrl" TEXT;
ALTER TABLE "Product" ALTER COLUMN "purity" DROP NOT NULL;

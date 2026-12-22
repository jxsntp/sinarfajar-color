-- Face shapes a product is styled for (2026-12-17). Additive; existing products keep an empty list.
ALTER TABLE "Product" ADD COLUMN "faceShapes" TEXT[] DEFAULT ARRAY[]::TEXT[];

import { db } from "@/lib/db";
import { photoUrl } from "./photo";

export function catalogCount(organizationId: string) {
  return db.product.count({ where: { organizationId, archived: false } });
}

/** Active catalog products with their first photo, for the dashboard. Every active product can be recommended. */
export async function activeProducts(organizationId: string) {
  const rows = await db.product.findMany({
    where: { organizationId, archived: false },
    select: {
      id: true, sku: true, name: true, category: true, goldColor: true,
      images: { select: { storagePath: true }, take: 1, orderBy: { createdAt: "asc" } },
    },
    orderBy: { sku: "asc" },
  });
  return rows.map((p) => ({
    id: p.id, sku: p.sku, name: p.name, category: p.category, gold: p.goldColor,
    photo: p.images[0] ? photoUrl(p.images[0].storagePath) : null,
  }));
}

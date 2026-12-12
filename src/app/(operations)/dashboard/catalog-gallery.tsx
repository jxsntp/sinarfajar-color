import Image from "next/image";
import Link from "next/link";
import type { activeProducts } from "@/domains/catalog/products";

type Product = Awaited<ReturnType<typeof activeProducts>>[number];
const categories: Record<string, string> = { earring: "Earrings", necklace: "Necklaces", ring: "Rings", bracelet: "Bracelets" };

/** The active catalog with photos. Every active product can be recommended on the phone. */
export function CatalogGallery({ products }: { products: Product[] }) {
  const groups = Object.entries(Object.groupBy(products, (p) => p.category));
  return (
    <section aria-labelledby="catalog">
      <h2 id="catalog">Catalog</h2>
      <p className="privacy-note">
        <strong>{products.length}</strong> products, all available for phone recommendations.{" "}
        <Link href="/admin/catalog">Manage the catalog</Link>
      </p>
      {groups.map(([category, items]) => (
        <div key={category}>
          <h3>{categories[category] ?? category} <small>({items!.length})</small></h3>
          <ul className="catalog-gallery">
            {items!.map((p) => (
              <li key={p.id}>
                {p.photo ? <Image unoptimized src={p.photo} alt={p.name} width={160} height={160} /> : <span className="catalog-nophoto">No photo</span>}
                <strong>{p.sku}</strong>
                <span>{p.name}</span>
                <small>{p.gold} gold</small>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

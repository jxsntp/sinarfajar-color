"use client";
import Image from "next/image";
import { useState } from "react";
import type { productIntelligence } from "@/domains/analytics/metrics";
const format = (n: number | null) =>
  n === null ? "Unavailable" : (n * 100).toFixed(1) + "%";
type Data = ReturnType<typeof productIntelligence>;
export function ProductTable({ data, photos = {} }: { data: Data; photos?: Record<string, string | null> }) {
  const [sort, setSort] = useState<
    "recommended" | "viewed" | "inquiries" | "tryOns" | "ctr"
  >("recommended");
  const rows = [...data.products].sort(
    (a, b) => (b[sort] ?? -1) - (a[sort] ?? -1) || a.sku.localeCompare(b.sku),
  );
  return (
    <section>
      <h2>Top products</h2>
      <label>
        Sort products
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as typeof sort)}
        >
          <option value="recommended">Most recommended</option>
          <option value="viewed">Most viewed</option>
          <option value="inquiries">Most requested</option>
          <option value="tryOns">Most tried on</option>
          <option value="ctr">Product CTR</option>
        </select>
      </label>
      {!rows.length && <p>No activity on the current catalog in these dates yet. Activity on archived demo products is in the Product performance export.</p>}
      {rows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Recommended</th>
                <th>Viewed</th>
                <th>CTR</th>
                <th>Inquiries</th>
                <th>Try-ons</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 10).map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="product-cell">
                    {photos[p.id] ? <Image unoptimized src={photos[p.id]!} alt="" width={44} height={44} /> : null}
                    {p.sku} · {p.name}
                    <br />
                    {p.brand} · {p.category}
                    {p.lowConversion && (
                      <>
                        <br />
                        High interest, low observed purchasing
                      </>
                    )}
                  </th>
                  <td>{p.recommended}</td>
                  <td>{p.viewed}</td>
                  <td>
                    {format(p.ctr)} ({p.clicks}/{p.impressions})
                  </td>
                  <td>{p.inquiries}</td>
                  <td>{p.tryOns}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

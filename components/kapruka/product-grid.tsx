"use client";

import type { Product } from "@/lib/types/shopping";
import { ProductCard } from "./product-card";

type ProductGridProps = {
  products: Product[];
};

/**
 * Displays products in a unified grid without category separation.
 * Products flow naturally across the grid regardless of their category or source.
 */
export function ProductGrid({ products }: ProductGridProps) {
  if (products.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Recommended products"
      className="grid w-full min-w-0 grid-cols-2 gap-3 md:grid-cols-3"
      role="list"
    >
      {products.map((product, index) => (
        <div
          className="min-w-0"
          key={`${product.id}-${index}`}
          role="listitem"
        >
          <ProductCard product={product} />
        </div>
      ))}
    </div>
  );
}

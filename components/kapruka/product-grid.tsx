"use client";

import type { Product } from "@/lib/types/shopping";
import { ProductCard } from "./product-card";

type ProductGridProps = {
  products: Product[];
};

export function ProductGrid({ products }: ProductGridProps) {
  if (products.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Recommended products"
      className="flex w-full min-w-0 flex-col gap-3"
      role="list"
    >
      {products.map((product, index) => (
        <div
          className="w-full min-w-0"
          key={`${product.id}-${index}`}
          role="listitem"
        >
          <ProductCard product={product} />
        </div>
      ))}
    </div>
  );
}

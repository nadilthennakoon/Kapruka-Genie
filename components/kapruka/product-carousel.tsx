"use client";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import type { Product } from "@/lib/types/shopping";
import { ProductCard } from "./product-card";

type ProductCarouselProps = {
  products: Product[];
};

export function ProductCarousel({ products }: ProductCarouselProps) {
  if (products.length === 0) return null;

  return (
    <Carousel aria-label="Recommended products" className="w-full max-w-full">
      <CarouselContent className="p-2">
        {products.map((product, index) => (
          <CarouselItem
            className="basis-full sm:basis-1/2 lg:basis-1/3"
            key={`${product.id}-${index}`}
          >
            <ProductCard product={product} />
          </CarouselItem>
        ))}
      </CarouselContent>
      {products.length > 1 && (
        <>
          <CarouselPrevious className="left-0" />
          <CarouselNext className="right-0" />
        </>
      )}
    </Carousel>
  );
}

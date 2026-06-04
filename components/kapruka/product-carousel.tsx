"use client";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import type { Language, Product } from "@/lib/types/shopping";
import { ProductCard } from "./product-card";

type ProductCarouselProps = {
  products: Product[];
  language: Language;
};

export function ProductCarousel({ products, language }: ProductCarouselProps) {
  if (products.length === 0) return null;

  return (
    <Carousel aria-label="Recommended products" className="w-full max-w-full">
      <CarouselContent>
        {products.map((product) => (
          <CarouselItem
            className="basis-full sm:basis-1/2 lg:basis-1/3"
            key={product.id}
          >
            <ProductCard language={language} product={product} />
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

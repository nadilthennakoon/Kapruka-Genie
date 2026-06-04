"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { t } from "@/lib/i18n/labels";
import type { Language, Product } from "@/lib/types/shopping";
import { useCartStore } from "@/stores/use-cart-store";
import Image from "next/image";

type ProductCardProps = {
  product: Product;
  language: Language;
  expanded?: boolean;
};

export function ProductCard({
  product,
  language,
  expanded = false,
}: ProductCardProps) {
  const addItem = useCartStore((s) => s.addItem);

  return (
    <Card className="w-full max-w-sm overflow-hidden">
      {product.imageUrl && (
        <div className="relative aspect-[4/3] w-full bg-muted">
          <Image
            alt={product.name}
            className="object-cover"
            fill
            sizes="(max-width: 400px) 100vw, 400px"
            src={product.imageUrl}
            unoptimized
          />
        </div>
      )}
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{product.name}</CardTitle>
        {expanded && product.deliveryInfo && (
          <CardDescription>{product.deliveryInfo}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="pb-2">
        <p className="font-semibold text-primary">
          {product.currency} {product.price.toLocaleString()}
        </p>
        {!product.inStock && (
          <p className="text-destructive text-sm">Out of stock</p>
        )}
      </CardContent>
      <CardFooter>
        <Button
          className="w-full"
          disabled={!product.inStock}
          onClick={() => addItem(product)}
          size="sm"
          type="button"
        >
          {t(language, "addToCart")}
        </Button>
      </CardFooter>
    </Card>
  );
}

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
import type { Product } from "@/lib/types/shopping";
import { useCartStore } from "@/stores/use-cart-store";
import { CheckIcon } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { useState } from "react";

type ProductCardProps = {
  product: Product;
  expanded?: boolean;
};

export function ProductCard({
  product,
  expanded = false,
}: ProductCardProps) {
  const addItem = useCartStore((s) => s.addItem);
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    addItem(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      initial={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <Card className="flex h-full w-full max-w-sm flex-col overflow-hidden border-t-4 border-t-kapruka-yellow">
        {product.imageUrl && (
          <div className="relative aspect-4/3 w-full bg-muted">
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
          <CardTitle className={expanded ? "text-lg" : "text-base"}>
            {product.name}
          </CardTitle>
          {product.reason && (
            <CardDescription className="line-clamp-2">
              {product.reason}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="flex-1 space-y-1 pb-2">
          <p className="font-semibold text-primary">
            {product.currency} {product.price.toLocaleString()}
          </p>
          {product.deliveryInfo && (
            <p className="text-muted-foreground text-xs">
              {product.deliveryInfo}
            </p>
          )}
          {product.inStock ? (
            <span className="kapruka-surface-yellow inline-block rounded-full px-2 py-0.5 font-medium text-xs">
              In stock
            </span>
          ) : (
            <p className="text-destructive text-xs">Out of stock</p>
          )}
        </CardContent>
        <CardFooter>
          <Button
            className={added ? "w-full" : "kapruka-btn-yellow w-full font-semibold"}
            disabled={!product.inStock}
            onClick={handleAdd}
            size="sm"
            type="button"
            variant={added ? "secondary" : "default"}
          >
            {added ? (
              <>
                <CheckIcon className="size-4" /> Added
              </>
            ) : (
              "Add to cart"
            )}
          </Button>
        </CardFooter>
      </Card>
    </motion.div>
  );
}

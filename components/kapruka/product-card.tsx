"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Product } from "@/lib/types/shopping";
import { useCartStore } from "@/stores/use-cart-store";
import { CheckCircle2Icon, ExternalLinkIcon, GiftIcon, ShoppingCartIcon } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";

type ProductCardProps = {
  product: Product;
  expanded?: boolean;
};

function ProductImage({ product }: { product: Product }) {
  if (product.imageUrl) {
    return (
      <div className="relative w-full overflow-hidden rounded-lg border bg-muted aspect-square">
        <Image alt={product.name} className="object-cover" fill sizes="(max-width: 640px) 45vw, 200px" src={product.imageUrl} unoptimized />
      </div>
    );
  }

  return (
    <div className="kapruka-surface-yellow flex w-full items-center justify-center rounded-lg border border-kapruka-yellow aspect-square">
      <GiftIcon className="size-8 text-primary" />
    </div>
  );
}

export function ProductCard({ product }: ProductCardProps) {
  const { items, addItem } = useCartStore();
  const inCart = items.some((item) => item.productId === product.id);

  const handleAddToCart = () => {
    if (inCart) return;
    addItem(product, 1);

    // Dispatch manual cart event for the AI agent
    window.dispatchEvent(
      new CustomEvent("cart-mutation", {
        detail: { action: "add", product },
      }),
    );
  };

  return (
    <motion.div animate={{ opacity: 1, y: 0 }} className="h-full min-w-0" initial={{ opacity: 0, y: 8 }} transition={{ duration: 0.25, ease: "easeOut" }}>
      <Card className="flex h-full min-w-0 flex-col gap-2 overflow-hidden border-border border-t-4 border-t-kapruka-yellow p-2.5 shadow-sm">
        <ProductImage product={product} />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="min-w-0 space-y-1">
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground" title={product.name}>
              {product.name}
            </h3>
            {product.reason && <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{product.reason}</p>}
            <p className="font-semibold text-primary text-sm">
              {product.currency} {product.price.toLocaleString()}
            </p>
            {product.inStock ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-600 text-xs">
                <CheckCircle2Icon className="size-3.5 shrink-0" />
                In stock
              </span>
            ) : (
              <p className="text-destructive text-xs">Out of stock</p>
            )}
          </div>
          <div className="mt-auto flex flex-col gap-2">
            {product.inStock && (
              <Button className="w-full shrink-0 font-semibold" disabled={inCart} onClick={handleAddToCart} size="sm" variant={inCart ? "secondary" : "default"}>
                <ShoppingCartIcon className="mr-1.5 size-4" />
                {inCart ? "In Cart" : "Add to Cart"}
              </Button>
            )}
            {product.url ? (
              <Button asChild className="kapruka-btn-yellow w-full shrink-0 font-semibold" size="sm">
                <a href={product.url} rel="noopener noreferrer" target="_blank">
                  View
                  <ExternalLinkIcon className="ml-1.5 size-3.5" />
                </a>
              </Button>
            ) : null}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

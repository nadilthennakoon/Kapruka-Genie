"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Product } from "@/lib/types/shopping";
import { cn } from "@/lib/utils";
import { CheckCircle2Icon, ExternalLinkIcon, GiftIcon } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";

type ProductCardProps = {
  product: Product;
  expanded?: boolean;
};

function ProductImage({
  product,
  expanded,
}: {
  product: Product;
  expanded: boolean;
}) {
  const sizeClass = expanded
    ? "size-24 sm:size-28"
    : "size-20 sm:size-24 md:size-28";

  if (product.imageUrl) {
    return (
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-lg border bg-muted",
          sizeClass
        )}
      >
        <Image
          alt={product.name}
          className="object-cover"
          fill
          sizes="112px"
          src={product.imageUrl}
          unoptimized
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "kapruka-surface-yellow flex shrink-0 items-center justify-center rounded-lg border border-kapruka-yellow",
        sizeClass
      )}
    >
      <GiftIcon className="size-7 text-primary sm:size-8" />
    </div>
  );
}

export function ProductCard({
  product,
  expanded = false,
}: ProductCardProps) {
  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="w-full min-w-0"
      initial={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <Card className="flex w-full min-w-0 flex-row items-start gap-3 overflow-visible border-border border-l-4 border-l-kapruka-yellow p-3 shadow-sm">
        <ProductImage expanded={expanded} product={product} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="min-w-0 space-y-1">
            <h3
              className={cn(
                "font-semibold text-foreground leading-snug break-words [overflow-wrap:anywhere]",
                expanded ? "text-base" : "text-sm"
              )}
              title={product.name}
            >
              {product.name}
            </h3>
            {product.reason && (
              <p
                className={cn(
                  "text-muted-foreground leading-relaxed",
                  expanded ? "line-clamp-3 text-sm" : "line-clamp-2 text-xs"
                )}
              >
                {product.reason}
              </p>
            )}
            <p className="font-semibold text-primary text-sm">
              {product.currency} {product.price.toLocaleString()}
            </p>
            {product.deliveryInfo && (
              <p className="text-muted-foreground text-xs">
                {product.deliveryInfo}
              </p>
            )}
            {product.inStock ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-600 text-xs">
                <CheckCircle2Icon className="size-3.5 shrink-0" />
                In stock
              </span>
            ) : (
              <p className="text-destructive text-xs">Out of stock</p>
            )}
          </div>
          {product.url ? (
            <Button
              asChild
              className="kapruka-btn-yellow mt-auto w-full shrink-0 font-semibold sm:w-auto sm:self-start"
              size="sm"
            >
              <a
                href={product.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                View
                <ExternalLinkIcon className="size-4" />
              </a>
            </Button>
          ) : null}
        </div>
      </Card>
    </motion.div>
  );
}

"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { t } from "@/lib/i18n/labels";
import type { Language } from "@/lib/types/shopping";
import { useCartStore } from "@/stores/use-cart-store";
import { useUIStore } from "@/stores/use-ui-store";
import { GiftIcon } from "lucide-react";
import Image from "next/image";

type CartDrawerProps = {
  language: Language;
};

function CartItemImage({
  imageUrl,
  name,
}: {
  imageUrl?: string;
  name: string;
}) {
  if (imageUrl) {
    return (
      <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border bg-muted">
        <Image
          alt={name}
          className="object-cover"
          fill
          sizes="64px"
          src={imageUrl}
          unoptimized
        />
      </div>
    );
  }

  return (
    <div className="kapruka-surface-yellow flex size-16 shrink-0 items-center justify-center rounded-lg border border-kapruka-yellow">
      <GiftIcon className="size-6 text-primary" />
    </div>
  );
}

export function CartDrawer({ language }: CartDrawerProps) {
  const { cartDrawerOpen, openCartDrawer, closeCartDrawer } = useUIStore();
  const { items, getTotal, getCount } = useCartStore();

  const handleOpenChange = (open: boolean) => {
    if (open) {
      openCartDrawer();
      return;
    }
    closeCartDrawer();
  };

  return (
    <Dialog onOpenChange={handleOpenChange} open={cartDrawerOpen}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t(language, "cart")} ({getCount()})
          </DialogTitle>
        </DialogHeader>
        <div className="flex-1 space-y-3 overflow-y-auto py-2">
          {items.length === 0 ? (
            <p className="text-muted-foreground text-center text-sm">
              Your cart is empty
            </p>
          ) : (
            items.map((item) => (
              <div
                className="flex gap-3 rounded-xl border border-border border-l-4 border-l-kapruka-yellow bg-card p-3 shadow-sm"
                key={item.productId}
              >
                <CartItemImage
                  imageUrl={item.product?.imageUrl}
                  name={item.product?.name ?? item.productId}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-sm">
                    {item.product?.name ?? item.productId}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    LKR {(item.product?.price ?? 0).toLocaleString()} each
                  </p>
                  {item.quantity > 1 ? (
                    <p className="text-muted-foreground text-xs">
                      Qty {item.quantity}
                    </p>
                  ) : null}
                  <p className="font-semibold text-primary text-sm">
                    LKR{" "}
                    {(
                      (item.product?.price ?? 0) * item.quantity
                    ).toLocaleString()}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
        {items.length > 0 && (
          <>
            <Separator />
            <div className="flex items-center justify-between font-semibold text-sm">
              <span>Subtotal</span>
              <span className="text-primary">
                LKR {getTotal().toLocaleString()}
              </span>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

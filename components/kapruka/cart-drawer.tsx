"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n/labels";
import type { Language, Product } from "@/lib/types/shopping";
import { useCartStore } from "@/stores/use-cart-store";
import { useUIStore } from "@/stores/use-ui-store";
import { GiftIcon, MinusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Image from "next/image";

type CartDrawerProps = {
  language: Language;
  onCartMutation?: (action: "increase" | "decrease" | "remove" | "clear", product?: Product) => void;
  onCheckout?: () => void;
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

export function CartDrawer({ language, onCartMutation, onCheckout }: CartDrawerProps) {
  const { cartDrawerOpen, openCartDrawer, closeCartDrawer } = useUIStore();
  const { items, getTotal, getCount, updateQuantity, removeItem, clearCart } = useCartStore();

  const handleOpenChange = (open: boolean) => {
    if (open) {
      openCartDrawer();
      return;
    }
    closeCartDrawer();
  };

  const handleIncrease = (item: any) => {
    updateQuantity(item.productId, item.quantity + 1);
    onCartMutation?.("increase", item.product);
    window.dispatchEvent(new CustomEvent("cart-mutation", { detail: { action: "increase", product: item.product } }));
  };

  const handleDecrease = (item: any) => {
    updateQuantity(item.productId, item.quantity - 1);
    onCartMutation?.("decrease", item.product);
    window.dispatchEvent(new CustomEvent("cart-mutation", { detail: { action: "decrease", product: item.product } }));
  };

  const handleRemove = (item: any) => {
    removeItem(item.productId);
    onCartMutation?.("remove", item.product);
    window.dispatchEvent(new CustomEvent("cart-mutation", { detail: { action: "remove", product: item.product } }));
  };

  const handleClear = () => {
    clearCart();
    onCartMutation?.("clear");
    window.dispatchEvent(new CustomEvent("cart-mutation", { detail: { action: "clear" } }));
  };

  const handleCheckout = () => {
    closeCartDrawer();
    onCheckout?.();
    window.dispatchEvent(new CustomEvent("checkout-intent"));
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
                  
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center rounded-md border border-border">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-none"
                        onClick={() => handleDecrease(item)}
                      >
                        <MinusIcon className="h-3 w-3" />
                      </Button>
                      <span className="w-8 text-center text-sm font-medium">
                        {item.quantity}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-none"
                        onClick={() => handleIncrease(item)}
                      >
                        <PlusIcon className="h-3 w-3" />
                      </Button>
                    </div>
                    
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => handleRemove(item)}
                    >
                      <Trash2Icon className="h-4 w-4" />
                    </Button>
                  </div>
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
            
            <div className="flex flex-col gap-2 pt-2">
              <Button onClick={handleCheckout} className="w-full">
                Proceed to Checkout
              </Button>
              <Button onClick={handleClear} variant="outline" className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive">
                Clear Cart
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

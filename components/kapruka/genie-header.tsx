"use client";

import { PlusIcon, ShoppingCartIcon, SparklesIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import { useUIStore } from "@/stores/use-ui-store";

/**
 * Top app bar: brand, "new chat" reset, and cart button with item count badge.
 *
 * EXTENSION POINT: the cart button opens the cart drawer (Phase: cart-checkout).
 * For now it toggles the UI store flag; the drawer component will subscribe.
 */
export function GenieHeader() {
  const cartCount = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0)
  );
  const openCartDrawer = useUIStore((state) => state.openCartDrawer);
  const resetJourney = useShoppingStore((state) => state.resetJourney);

  return (
    <header className="flex items-center justify-between gap-2 border-b border-border bg-background/80 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/60 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary"
        >
          <SparklesIcon className="size-4" />
        </span>
        <div className="leading-tight">
          <p className="font-semibold text-sm">Kapruka Genie</p>
          <p className="text-xs text-muted-foreground">Sri Lankan shopping concierge</p>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button
          aria-label="New chat"
          onClick={resetJourney}
          size="icon"
          variant="ghost"
        >
          <PlusIcon className="size-4" />
        </Button>
        <Button
          aria-label="Open cart"
          className="relative"
          onClick={openCartDrawer}
          size="icon"
          variant="ghost"
        >
          <ShoppingCartIcon className="size-4" />
          {cartCount > 0 && (
            <Badge
              className="absolute -right-1 -top-1 size-5 justify-center rounded-full p-0 text-[10px] tabular-nums"
              variant="default"
            >
              {cartCount}
            </Badge>
          )}
        </Button>
      </div>
    </header>
  );
}

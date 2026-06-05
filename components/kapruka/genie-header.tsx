"use client";

import { PlusIcon, ShoppingCartIcon, SparklesIcon } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import { useUIStore } from "@/stores/use-ui-store";

export function GenieHeader() {
  const cartCount = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0)
  );
  const openCartDrawer = useUIStore((state) => state.openCartDrawer);
  const resetJourney = useShoppingStore((state) => state.resetJourney);

  return (
    <header className="kapruka-header-gradient flex items-center justify-between gap-2 px-4 py-3 text-primary-foreground shadow-md pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex items-center gap-3">
        <div className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-white/95 p-1 shadow-sm">
          <Image
            alt="Kapruka"
            className="object-contain"
            fill
            sizes="36px"
            src="https://www.kapruka.com/static/image/logo.jpg?v2"
            unoptimized
          />
        </div>
        <div className="leading-tight">
          <p className="flex items-center gap-1.5 font-semibold text-sm">
            Kapruka Genie
            <SparklesIcon className="size-3.5 text-accent" />
          </p>
          <p className="text-xs text-white/80">
            Sri Lanka&apos;s trusted shopping concierge
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button
          aria-label="New chat"
          className="text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
          onClick={resetJourney}
          size="icon"
          variant="ghost"
        >
          <PlusIcon className="size-4" />
        </Button>
        <Button
          aria-label="Open cart"
          className="relative text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
          onClick={openCartDrawer}
          size="icon"
          variant="ghost"
        >
          <ShoppingCartIcon className="size-4" />
          {cartCount > 0 && (
            <Badge
              className="absolute -right-1 -top-1 size-5 justify-center rounded-full border-0 bg-accent p-0 text-[10px] text-accent-foreground tabular-nums"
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

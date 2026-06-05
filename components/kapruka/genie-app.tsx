"use client";

import {
  PlusIcon,
  SettingsIcon,
  ShoppingCartIcon,
} from "lucide-react";
import { useState } from "react";
import { CartDrawer } from "@/components/kapruka/cart-drawer";
import { ChatTabs, type ChatTab } from "@/components/kapruka/chat-tabs";
import { GenieChat } from "@/components/kapruka/genie-chat";
import { GenieHistory } from "@/components/kapruka/genie-history";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import { useUIStore } from "@/stores/use-ui-store";

export function GenieApp() {
  const language = useShoppingStore((s) => s.language);
  const [activeTab, setActiveTab] = useState<ChatTab>("chat");
  const cartCount = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0)
  );
  const openCartDrawer = useUIStore((state) => state.openCartDrawer);
  const resetJourney = useShoppingStore((state) => state.resetJourney);

  return (
    <div className="kapruka-chat-surface flex h-dvh flex-col overflow-hidden text-foreground">
      <div className="flex shrink-0 flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <h1 className="font-semibold text-base text-foreground tracking-tight sm:text-lg">
            Kapruka Genie
          </h1>

          <div className="flex items-center gap-2">
            <Button
              aria-label="Open cart"
              className="kapruka-header-pill relative h-9 gap-2 rounded-full px-3 shadow-none"
              onClick={openCartDrawer}
              size="sm"
              variant="ghost"
            >
              <ShoppingCartIcon className="size-4 shrink-0" />
              <span className="hidden text-sm sm:inline">
                {cartCount > 0 ? `Cart (${cartCount})` : "Cart"}
              </span>
              {cartCount > 0 && (
                <Badge
                  className="kapruka-surface-yellow absolute -right-1 -top-1 size-5 justify-center rounded-full border-0 p-0 text-[10px] tabular-nums sm:hidden"
                  variant="default"
                >
                  {cartCount}
                </Badge>
              )}
            </Button>

            <Button
              aria-label="New chat"
              className="kapruka-header-pill h-9 gap-2 rounded-full px-3 shadow-none"
              onClick={resetJourney}
              size="sm"
              variant="ghost"
            >
              <PlusIcon className="size-4" />
              <span className="hidden text-sm sm:inline">New</span>
            </Button>

            <Button
              aria-label="Settings"
              className="kapruka-header-pill size-9 rounded-full shadow-none"
              size="icon"
              variant="ghost"
            >
              <SettingsIcon className="size-4" />
            </Button>
          </div>
        </div>

        <ChatTabs active={activeTab} onChange={setActiveTab} />
      </div>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {activeTab === "chat" ? <GenieChat /> : <GenieHistory />}
      </main>
      <CartDrawer language={language} />
    </div>
  );
}

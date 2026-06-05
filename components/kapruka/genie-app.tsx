"use client";

import { CartDrawer } from "@/components/kapruka/cart-drawer";
import { GenieChat } from "@/components/kapruka/genie-chat";
import { GenieHeader } from "@/components/kapruka/genie-header";
import { useShoppingStore } from "@/stores/use-shopping-store";

/**
 * Full-screen layout orchestrator for Kapruka Genie.
 *
 * Layout (mobile-first):
 *   ┌───────────────────────────┐
 *   │ GenieHeader (logo, cart)  │
 *   ├───────────────────────────┤
 *   │ GenieChat (flex-1)        │  conversation + sticky prompt input
 *   └───────────────────────────┘
 *
 * EXTENSION POINTS: CartDrawer + CheckoutStepper (Phase: cart-checkout) mount
 * here as overlays so they're available from any screen.
 */
export function GenieApp() {
  const language = useShoppingStore((s) => s.language);

  return (
    <div className="kapruka-chat-surface flex h-dvh flex-col overflow-hidden text-foreground">
      <GenieHeader />
      <main className="flex min-h-0 flex-1 flex-col">
        <GenieChat />
      </main>
      <CartDrawer language={language} />
    </div>
  );
}

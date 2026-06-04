"use client";

import { GenieChat } from "@/components/kapruka/genie-chat";
import { GenieHeader } from "@/components/kapruka/genie-header";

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
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <GenieHeader />
      <main className="flex min-h-0 flex-1 flex-col">
        <GenieChat />
      </main>
      {/* EXTENSION POINT: <CartDrawer /> (Phase: cart-checkout) */}
    </div>
  );
}

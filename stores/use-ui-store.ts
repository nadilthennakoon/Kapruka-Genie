"use client";

import { create } from "zustand";

/** Checkout stepper steps (Phase 7). */
export type CheckoutStep = "cart" | "delivery" | "recipient" | "payment";

/**
 * Ephemeral UI chrome state — drawer visibility and checkout step. Intentionally
 * NOT persisted; it resets on reload.
 */
interface UIState {
  cartDrawerOpen: boolean;
  checkoutStep: CheckoutStep;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  toggleCartDrawer: () => void;
  setCheckoutStep: (step: CheckoutStep) => void;
}

export const useUIStore = create<UIState>((set) => ({
  cartDrawerOpen: false,
  checkoutStep: "cart",
  openCartDrawer: () => set({ cartDrawerOpen: true }),
  closeCartDrawer: () => set({ cartDrawerOpen: false }),
  toggleCartDrawer: () =>
    set((state) => ({ cartDrawerOpen: !state.cartDrawerOpen })),
  setCheckoutStep: (checkoutStep) => set({ checkoutStep }),
}));

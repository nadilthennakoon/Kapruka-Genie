"use client";

import { create } from "zustand";

export type CheckoutStep = "cart" | "delivery" | "recipient" | "payment";

interface UiStore {
  cartOpen: boolean;
  checkoutStep: CheckoutStep;
  setCartOpen: (open: boolean) => void;
  setCheckoutStep: (step: CheckoutStep) => void;
  openCheckout: () => void;
}

export const useUiStore = create<UiStore>((set) => ({
  cartOpen: false,
  checkoutStep: "cart",
  setCartOpen: (cartOpen) => set({ cartOpen }),
  setCheckoutStep: (checkoutStep) => set({ checkoutStep }),
  openCheckout: () => set({ cartOpen: true, checkoutStep: "cart" }),
}));

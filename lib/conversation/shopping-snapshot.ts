"use client";

import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import type { ShoppingState } from "@/lib/types/shopping";

export function buildShoppingStateSnapshot(): Partial<ShoppingState> {
  const shopping = useShoppingStore.getState();
  const cart = useCartStore.getState().items;
  return {
    language: shopping.language,
    journey: shopping.journey,
    cart,
    recipient: shopping.recipient,
    budget: shopping.budget,
    deliveryCity: shopping.deliveryCity,
    deliveryDate: shopping.deliveryDate,
  };
}

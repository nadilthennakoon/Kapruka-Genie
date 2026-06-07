"use client";

import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import type { CartItem, JourneyState, ShoppingState } from "@/lib/types/shopping";

const emptyJourney: JourneyState = {
  type: null,
  step: 0,
  fields: {},
  missingFields: [],
};

export function resetConversationState(): void {
  useShoppingStore.getState().resetJourney();
  useShoppingStore.setState({
    language: "english",
    recipient: undefined,
    budget: undefined,
    deliveryCity: undefined,
    deliveryDate: undefined,
  });
  useCartStore.getState().clearCart();
}

export function restoreConversationSnapshot(
  shopping: Partial<ShoppingState> | null,
  cart: CartItem[]
): void {
  if (shopping) {
    useShoppingStore.setState({
      language: shopping.language ?? "english",
      journey: shopping.journey ?? emptyJourney,
      recipient: shopping.recipient,
      budget: shopping.budget,
      deliveryCity: shopping.deliveryCity,
      deliveryDate: shopping.deliveryDate,
    });
  } else {
    useShoppingStore.getState().resetJourney();
  }

  useCartStore.setState({ items: cart });
}

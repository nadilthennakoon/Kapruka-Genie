import type { ShoppingState } from "@/lib/types/shopping";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";

/** Snapshot client stores into the shape expected by `/api/chat`. */
export function buildShoppingState(): ShoppingState {
  const {
    language,
    journey,
    recipient,
    budget,
    deliveryCity,
    deliveryDate,
  } = useShoppingStore.getState();
  const { items } = useCartStore.getState();

  return {
    language,
    journey,
    cart: items,
    recipient,
    budget,
    deliveryCity,
    deliveryDate,
  };
}

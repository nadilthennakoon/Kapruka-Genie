/**
 * Shared domain types for Kapruka Genie.
 *
 * These types are the contract between the parsers (`lib/kapruka/parsers.ts`),
 * the Zustand stores (`stores/*`), the session store (`lib/session/*`), and the
 * generative UI renderers (`components/kapruka/*`). MCP tool output is always
 * parsed into these shapes before reaching the UI.
 */

export type Language = "english" | "sinhala" | "tamil" | "tanglish" | "singlish";

export type JourneyType = "gift" | "cake" | "flower" | null;

export interface Product {
  id: string;
  name: string;
  price: number;
  currency: string;
  imageUrl?: string;
  inStock: boolean;
  url?: string;
  /** Short reasoning / recommendation note shown above or beside the product. */
  reason?: string;
  deliveryInfo?: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
  product?: Product;
}

export interface Category {
  id: string;
  name: string;
  slug?: string;
  imageUrl?: string;
  /** Number of products in this category, if available. */
  productCount?: number;
}

export interface DeliveryQuote {
  city: string;
  date: string;
  rate: number;
  currency?: string;
  perishableWarning?: string;
}

export interface OrderResult {
  orderNumber: string;
  paymentUrl: string;
}

/**
 * A single step in an order's lifecycle, rendered by the (future) OrderTimeline
 * generative UI component.
 */
export interface OrderTimelineStep {
  status: string;
  label: string;
  date?: string;
  completed: boolean;
}

export interface OrderTimeline {
  orderNumber: string;
  currentStatus: string;
  steps: OrderTimelineStep[];
}

/**
 * Journey advisor state (Gift / Cake / Flower flows). Computed against the
 * journey definitions in `lib/ai/system-prompt.ts` and (Phase 6)
 * `lib/journeys/journey-engine.ts`.
 */
export interface JourneyState {
  type: JourneyType;
  step: number;
  fields: Record<string, string | number>;
  missingFields: string[];
}

/**
 * The full shopping state. A serializable subset is sent to `/api/chat` on each
 * message and persisted to Vercel KV per session.
 */
export interface ShoppingState {
  language: Language;
  journey: JourneyState;
  cart: CartItem[];
  /** Convenience denormalized fields injected into the system prompt. */
  recipient?: string;
  budget?: number;
  deliveryCity?: string;
  deliveryDate?: string;
}

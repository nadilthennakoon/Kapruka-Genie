export type Language = "english" | "sinhala" | "tanglish";

export type JourneyType = "gift" | "cake" | "flower" | null;

export interface Product {
  id: string;
  name: string;
  price: number;
  currency: string;
  imageUrl?: string;
  inStock: boolean;
  url?: string;
  deliveryInfo?: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
  product?: Product;
}

export interface DeliveryQuote {
  city: string;
  date: string;
  rate: number;
  perishableWarning?: string;
  available?: boolean;
}

export interface RecipientInfo {
  name: string;
  phone: string;
  address: string;
  senderName?: string;
  giftMessage?: string;
}

export interface OrderResult {
  orderNumber: string;
  paymentUrl: string;
}

export interface OrderTimelineStep {
  label: string;
  status: "completed" | "current" | "upcoming";
  timestamp?: string;
}

export interface JourneyState {
  type: JourneyType;
  step: number;
  fields: Record<string, string | number>;
  missingFields: string[];
}

export interface ShoppingState {
  language: Language;
  journey: JourneyState | null;
  recipient?: RecipientInfo;
  budget?: { min?: number; max?: number };
  deliveryQuote?: DeliveryQuote;
  sessionId?: string;
}

export const defaultShoppingState = (): ShoppingState => ({
  language: "english",
  journey: null,
});

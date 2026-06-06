import type { UIMessage } from "ai";
import type { CartItem, ShoppingState } from "@/lib/types/shopping";

export interface ConversationMeta {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationRow extends ConversationMeta {
  user_id: string;
  messages: UIMessage[];
  shopping: Partial<ShoppingState> | null;
  cart: CartItem[];
}

export interface CreateConversationInput {
  title?: string;
  messages?: UIMessage[];
  shopping?: Partial<ShoppingState> | null;
  cart?: CartItem[];
}

export interface SaveConversationInput {
  messages: UIMessage[];
  shopping: Partial<ShoppingState> | null;
  cart: CartItem[];
  title?: string;
}

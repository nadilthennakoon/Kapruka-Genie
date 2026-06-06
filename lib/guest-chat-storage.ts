"use client";

import type { UIMessage } from "ai";
import type { CartItem, ShoppingState } from "@/lib/types/shopping";

const STORAGE_KEY = "kapruka-guest-chat-pending";

export interface GuestChatPayload {
  messages: UIMessage[];
  shopping: Partial<ShoppingState>;
  cart: CartItem[];
}

export function stashGuestChat(payload: GuestChatPayload): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Quota or private mode — migration may fall back to in-memory ref.
  }
}

export function readStashedGuestChat(): GuestChatPayload | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as GuestChatPayload;
  } catch {
    return null;
  }
}

export function clearStashedGuestChat(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

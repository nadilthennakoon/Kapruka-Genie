import type { ShoppingState } from "@/lib/types/shopping";
import type { SessionStore } from "./session-store";

const store = new Map<string, Partial<ShoppingState>>();

export const memorySessionStore: SessionStore = {
  async get(sessionId) {
    return store.get(sessionId) ?? null;
  },
  async save(sessionId, state) {
    store.set(sessionId, { ...store.get(sessionId), ...state });
  },
};

import type { ShoppingState } from "@/lib/types/shopping";

export interface SessionStore {
  get(sessionId: string): Promise<Partial<ShoppingState> | null>;
  save(
    sessionId: string,
    state: Partial<ShoppingState>
  ): Promise<void>;
}

const SESSION_TTL_SECONDS = 60 * 60 * 24;

export { SESSION_TTL_SECONDS };

import type { ShoppingState } from "@/lib/types/shopping";

/**
 * Abstraction over server-side session persistence. The default implementation
 * is Vercel KV (`lib/session/kv-session-store.ts`), but this interface keeps the
 * chat route decoupled from the storage backend (Phase: session-i18n wires the
 * `/api/session` route and cookie-based session ids on top of this).
 */
export interface SessionStore {
  get(sessionId: string): Promise<Partial<ShoppingState> | null>;
  save(sessionId: string, state: Partial<ShoppingState>): Promise<void>;
}

/** Default session TTL: 24 hours (in seconds). */
export const SESSION_TTL_SECONDS = 60 * 60 * 24;

export const sessionKey = (sessionId: string) => `kapruka:session:${sessionId}`;

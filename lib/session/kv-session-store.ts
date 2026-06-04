import type { ShoppingState } from "@/lib/types/shopping";
import { kv } from "@vercel/kv";
import type { SessionStore } from "./session-store";
import { SESSION_TTL_SECONDS } from "./session-store";

function sessionKey(sessionId: string) {
  return `kapruka:session:${sessionId}`;
}

export const kvSessionStore: SessionStore = {
  async get(sessionId) {
    return kv.get<Partial<ShoppingState>>(sessionKey(sessionId));
  },
  async save(sessionId, state) {
    await kv.set(sessionKey(sessionId), state, {
      ex: SESSION_TTL_SECONDS,
    });
  },
};

export function isKvConfigured() {
  return Boolean(
    process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN
  );
}

import { createClient, type VercelKV } from "@vercel/kv";
import type { ShoppingState } from "@/lib/types/shopping";
import {
  SESSION_TTL_SECONDS,
  sessionKey,
  type SessionStore,
} from "@/lib/session/session-store";

/**
 * Vercel KV–backed session store.
 *
 * Degrades gracefully: if `KV_REST_API_URL` / `KV_REST_API_TOKEN` are not set
 * (e.g. local dev without an Upstash store), `get` returns `null` and `save`
 * is a no-op, so the chat route still works.
 */
let client: VercelKV | null | undefined;

function getClient(): VercelKV | null {
  if (client !== undefined) {
    return client;
  }

  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    client = null;
    return client;
  }

  client = createClient({ url, token });
  return client;
}

export const kvSessionStore: SessionStore = {
  async get(sessionId) {
    const kv = getClient();
    if (!kv) {
      return null;
    }
    try {
      return await kv.get<Partial<ShoppingState>>(sessionKey(sessionId));
    } catch (error) {
      console.error("[kv-session-store] get failed", error);
      return null;
    }
  },

  async save(sessionId, state) {
    const kv = getClient();
    if (!kv) {
      return;
    }
    try {
      await kv.set(sessionKey(sessionId), state, { ex: SESSION_TTL_SECONDS });
    } catch (error) {
      console.error("[kv-session-store] save failed", error);
    }
  },
};

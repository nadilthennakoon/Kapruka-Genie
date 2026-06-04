import { createClient, type VercelKV } from "@vercel/kv";
import type { ShoppingState } from "@/lib/types/shopping";
import {
  SESSION_TTL_SECONDS,
  sessionKey,
  type SessionStore,
} from "@/lib/session/session-store";
import { logger } from "@/lib/logger";

const SCOPE = "kv-session-store";

/**
 * Vercel KV–backed session store.
 *
 * Degrades gracefully: if `KV_REST_API_URL` / `KV_REST_API_TOKEN` are not set
 * (e.g. local dev without an Upstash store), `get` returns `null` and `save`
 * is a no-op, so the chat route still works.
 */
let client: VercelKV | null | undefined;
let warnedMissingEnv = false;

function getClient(): VercelKV | null {
  if (client !== undefined) {
    return client;
  }

  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    if (!warnedMissingEnv) {
      warnedMissingEnv = true;
      logger.warn(
        SCOPE,
        "KV env not configured; session persistence is disabled (no-op)",
        { hasUrl: Boolean(url), hasToken: Boolean(token) }
      );
    }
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
      logger.error(SCOPE, "KV get failed", { sessionId, error });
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
      logger.error(SCOPE, "KV save failed", { sessionId, error });
    }
  },
};

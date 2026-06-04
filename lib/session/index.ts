import { kvSessionStore } from "./kv-session-store";
import { memorySessionStore } from "./memory-session-store";
import type { SessionStore } from "./session-store";

function isKvConfigured() {
  return Boolean(
    process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN
  );
}

export function getSessionStore(): SessionStore {
  return isKvConfigured() ? kvSessionStore : memorySessionStore;
}

export type { SessionStore } from "./session-store";

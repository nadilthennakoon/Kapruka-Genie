import { isKvConfigured, kvSessionStore } from "./kv-session-store";
import { memorySessionStore } from "./memory-session-store";
import type { SessionStore } from "./session-store";

export function getSessionStore(): SessionStore {
  return isKvConfigured() ? kvSessionStore : memorySessionStore;
}

export type { SessionStore } from "./session-store";

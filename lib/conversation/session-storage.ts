"use client";

const ACTIVE_CONVERSATION_KEY = "kapruka-active-conversation-id";

/** Persists the active chat id for the current browser tab session (cleared when tab closes). */
export function getSessionActiveConversationId(): string | null {
  try {
    return sessionStorage.getItem(ACTIVE_CONVERSATION_KEY);
  } catch {
    return null;
  }
}

export function setSessionActiveConversationId(id: string): void {
  try {
    sessionStorage.setItem(ACTIVE_CONVERSATION_KEY, id);
  } catch {
    // Private mode or quota — ignore.
  }
}

export function clearSessionActiveConversationId(): void {
  try {
    sessionStorage.removeItem(ACTIVE_CONVERSATION_KEY);
  } catch {
    // ignore
  }
}

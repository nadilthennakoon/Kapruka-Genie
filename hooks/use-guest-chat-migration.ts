"use client";

import type { UIMessage } from "ai";
import { useEffect, useRef } from "react";
import type { GuestChatPayload } from "@/lib/guest-chat-storage";
import {
  clearStashedGuestChat,
  readStashedGuestChat,
} from "@/lib/guest-chat-storage";
import type { ConversationRow } from "@/lib/types/conversation";

interface UseGuestChatMigrationOptions {
  isLoaded: boolean;
  isSignedIn: boolean;
  getLiveGuestSnapshot: () => GuestChatPayload | null;
  onMigrated: (conversation: ConversationRow) => void;
  onLoadExisting: () => Promise<void>;
}

async function migrateGuestPayload(
  payload: GuestChatPayload
): Promise<ConversationRow | null> {
  if (payload.messages.length === 0) {
    return null;
  }

  const res = await fetch("/api/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: payload.messages,
      shopping: payload.shopping,
      cart: payload.cart,
    }),
  });

  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as { conversation: ConversationRow };
  return data.conversation;
}

/**
 * On sign-in, auto-save the guest chat to Supabase (stashed payload or live ref).
 */
export function useGuestChatMigration({
  isLoaded,
  isSignedIn,
  getLiveGuestSnapshot,
  onMigrated,
  onLoadExisting,
}: UseGuestChatMigrationOptions): void {
  const bootstrapped = useRef(false);
  const migrating = useRef(false);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    if (!isSignedIn) {
      bootstrapped.current = false;
      migrating.current = false;
      return;
    }

    if (bootstrapped.current || migrating.current) {
      return;
    }

    migrating.current = true;
    bootstrapped.current = true;

    void (async () => {
      try {
        const stashed = readStashedGuestChat();
        const live = getLiveGuestSnapshot();
        const payload =
          stashed ??
          (live && live.messages.length > 0 ? live : null);

        if (payload) {
          const conversation = await migrateGuestPayload(payload);
          clearStashedGuestChat();
          if (conversation) {
            onMigrated(conversation);
            return;
          }
        }

        await onLoadExisting();
      } finally {
        migrating.current = false;
      }
    })();
  }, [
    getLiveGuestSnapshot,
    isLoaded,
    isSignedIn,
    onLoadExisting,
    onMigrated,
  ]);
}

export type { GuestChatPayload };

"use client";

import { useChat } from "@ai-sdk/react";
import { SparklesIcon } from "lucide-react";
import { useCallback } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  PromptInput,
  PromptInputFooter,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { MessageRenderer } from "@/components/kapruka/message-renderer";
import {
  type ChipSelection,
  QuickReplyChips,
} from "@/components/kapruka/quick-reply-chips";
import { detectLanguage } from "@/lib/i18n/detect-language";
import {
  advanceJourney,
  journeyStartState,
} from "@/lib/journeys/journey-engine";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import type { ShoppingState } from "@/lib/types/shopping";

/**
 * TODO — Architecture: Kapruka Genie chat surface.
 *
 * Docs: https://sdk.vercel.ai/docs/ai-sdk-ui (useChat)
 *       https://ai-sdk.dev/elements/overview (AI Elements)
 *
 * `useChat` posts to `/api/chat` (the default transport). On every send we attach
 * the live client `shoppingState` (cart + journey + language) and `sessionId`
 * via the `sendMessage` `body` option, so the server system prompt and KV
 * session stay in sync. Messages render through `MessageRenderer`, which is the
 * extension point for generative tool UI (Phase: generative-ui).
 *
 * EXTENSION POINTS:
 *  - quick-reply-chips (Phase: journey-engine) sit between the conversation and
 *    the prompt input and call `sendMessage` with journey context.
 *  - cart-drawer / checkout-stepper (Phase: cart-checkout) are mounted by the
 *    parent shell and read the cart store.
 */

export function GenieChat() {
  const { messages, sendMessage, status } = useChat();
  const language = useShoppingStore((s) => s.language);
  const journey = useShoppingStore((s) => s.journey);

  const buildShoppingState = useCallback((): Partial<ShoppingState> => {
    const shopping = useShoppingStore.getState();
    const cart = useCartStore.getState().items;
    return {
      language: shopping.language,
      journey: shopping.journey,
      cart,
      recipient: shopping.recipient,
      budget: shopping.budget,
      deliveryCity: shopping.deliveryCity,
      deliveryDate: shopping.deliveryDate,
    };
  }, []);

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return;
      }
      // Detect and lock the session language from the first user message.
      if (messages.length === 0) {
        useShoppingStore.getState().setLanguage(detectLanguage(trimmed));
      }
      sendMessage(
        { text: trimmed },
        {
          body: {
            shoppingState: buildShoppingState(),
            sessionId: useShoppingStore.getState().sessionId,
          },
        }
      );
    },
    [messages.length, sendMessage, buildShoppingState]
  );

  const handleChipSelect = useCallback(
    (selection: ChipSelection) => {
      const { setJourney, journey: current } = useShoppingStore.getState();
      if (selection.startJourney) {
        setJourney(journeyStartState(selection.startJourney));
      } else if (selection.field && selection.value !== undefined) {
        setJourney(advanceJourney(current, selection.field, selection.value));
      }
      send(selection.message);
    },
    [send]
  );

  const handleSubmit = useCallback(
    (message: PromptInputMessage) => {
      send(message.text ?? "");
    },
    [send]
  );

  const isEmpty = messages.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Conversation>
        <ConversationContent className="mx-auto w-full max-w-2xl">
          {isEmpty ? (
            <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-4">
              <ConversationEmptyState
                description="Your friendly Sri Lankan shopping concierge. Ask me to find a gift, order a cake, send flowers, or track an order."
                icon={<SparklesIcon className="size-8 text-primary" />}
                title="Hi, I'm Kapruka Genie 🇱🇰"
              />
              <QuickReplyChips
                journey={journey}
                language={language}
                onSelect={handleChipSelect}
                showStarters
              />
            </div>
          ) : (
            messages.map((message) => (
              <MessageRenderer key={message.id} message={message} />
            ))
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      {!isEmpty && (
        <div className="mx-auto w-full max-w-2xl">
          <QuickReplyChips
            journey={journey}
            language={language}
            onSelect={handleChipSelect}
          />
        </div>
      )}

      <div className="mx-auto w-full max-w-2xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <PromptInput className="rounded-2xl" onSubmit={handleSubmit}>
          <PromptInputTextarea placeholder="Ask Kapruka Genie anything…" />
          <PromptInputFooter>
            <PromptInputTools />
            <PromptInputSubmit status={status} />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}

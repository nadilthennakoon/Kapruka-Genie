"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
} from "ai";
import { AlertTriangleIcon, SparklesIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { t } from "@/lib/i18n/labels";
import { logger } from "@/lib/logger";
import {
  advanceJourney,
  journeyStartState,
} from "@/lib/journeys/journey-engine";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import type { Product, ShoppingState } from "@/lib/types/shopping";

/**
 * Input shape for the client-side `add_to_cart` tool, mirroring the zod
 * `inputSchema` declared on the server (`app/api/chat/route.ts`).
 */
interface AddToCartInput {
  product_id: string;
  name: string;
  price: number;
  currency: string;
  image_url?: string;
  quantity?: number;
}

/**
 * Snapshot the live client shopping state (cart + journey + language + delivery
 * details) directly from the Zustand stores. Read fresh on EVERY request — both
 * for user-typed messages and for automatic tool-result submissions — so the
 * server system prompt always reflects the current cart.
 */
function buildShoppingStateSnapshot(): Partial<ShoppingState> {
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
}

/**
 * TODO — Architecture: Kapruka Genie chat surface.
 *
 * Docs: https://sdk.vercel.ai/docs/ai-sdk-ui (useChat)
 *       https://ai-sdk.dev/elements/overview (AI Elements)
 *
 * `useChat` posts to `/api/chat` via a `DefaultChatTransport` whose
 * `prepareSendMessagesRequest` attaches the live client `shoppingState`
 * (cart + journey + language) and `sessionId` to the body on EVERY request —
 * including automatic tool-result resubmissions — so the server system prompt
 * and KV session stay in sync. The client-side `add_to_cart` tool is handled in
 * `onToolCall`. Messages render through `MessageRenderer`, which is the
 * extension point for generative tool UI (Phase: generative-ui).
 *
 * EXTENSION POINTS:
 *  - quick-reply-chips (Phase: journey-engine) sit between the conversation and
 *    the prompt input and call `sendMessage` with journey context.
 *  - cart-drawer / checkout-stepper (Phase: cart-checkout) are mounted by the
 *    parent shell and read the cart store.
 */

export function GenieChat() {
  // A single transport instance keeps `prepareSendMessagesRequest` wired for the
  // lifetime of the chat. It injects a FRESH shopping state + sessionId into the
  // body on every request, including automatic tool-result resubmissions which
  // do not go through our `send` helper.
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ id, messages, trigger, messageId }) => ({
          body: {
            id,
            messages,
            trigger,
            messageId,
            shoppingState: buildShoppingStateSnapshot(),
            sessionId: useShoppingStore.getState().sessionId,
          },
        }),
      }),
    []
  );

  const { messages, sendMessage, status, error, regenerate, addToolResult } =
    useChat({
      transport,
      // The agent calls the client-side `add_to_cart` tool: add the product to
      // the cart (skip if already present) and report the result back.
      onToolCall: ({ toolCall }) => {
        if (toolCall.toolName !== "add_to_cart") {
          return;
        }
        const input = toolCall.input as AddToCartInput;
        const cart = useCartStore.getState();
        const alreadyInCart = cart.items.some(
          (item) => item.productId === input.product_id
        );
        if (!alreadyInCart) {
          const product: Product = {
            id: input.product_id,
            name: input.name,
            price: input.price,
            currency: input.currency,
            imageUrl: input.image_url,
            inStock: true,
          };
          cart.addItem(product, input.quantity ?? 1);
        }
        addToolResult({
          tool: "add_to_cart",
          toolCallId: toolCall.toolCallId,
          output: {
            added: !alreadyInCart,
            alreadyInCart,
            productId: input.product_id,
          },
        });
      },
      // After a client tool result is added, automatically resubmit so the agent
      // can continue (e.g. proceed to validate delivery / place the order).
      sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
      onError: (err) => {
        logger.error("genie-chat", "useChat stream error", { error: err });
      },
    });
  const language = useShoppingStore((s) => s.language);
  const journey = useShoppingStore((s) => s.journey);
  // Stream-level failures (MCP down, rate limit, network) surface here. Tool
  // result errors are handled inline by MessageRenderer. We track the dismissed
  // error message so a brand-new failure re-surfaces the banner.
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const errorKey = error ? (error.message || "error") : null;
  const showError = errorKey !== null && errorKey !== dismissedError;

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
      // shoppingState + sessionId are injected by the transport's
      // `prepareSendMessagesRequest` on every request.
      sendMessage({ text: trimmed });
    },
    [messages.length, sendMessage]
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

      {showError && (
        <div className="mx-auto w-full max-w-2xl px-4 pb-2">
          <Alert role="alert" variant="destructive">
            <AlertTriangleIcon />
            <AlertTitle>{t(language, "errorTitle")}</AlertTitle>
            <AlertDescription>{t(language, "errorBody")}</AlertDescription>
            <div className="col-start-2 mt-2 flex gap-2">
              <Button
                onClick={() => {
                  setDismissedError(null);
                  regenerate();
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                {t(language, "tryAgain")}
              </Button>
              <Button
                onClick={() => setDismissedError(errorKey)}
                size="sm"
                type="button"
                variant="ghost"
              >
                {t(language, "dismiss")}
              </Button>
            </div>
          </Alert>
        </div>
      )}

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

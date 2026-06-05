"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
} from "ai";
import { AlertTriangleIcon, CakeIcon, Flower2Icon, GiftIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Loader } from "@/components/ai-elements/loader";
import {
  Message,
  MessageContent,
} from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  PromptInput,
  PromptInputFooter,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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

interface AddToCartInput {
  product_id: string;
  name: string;
  price: number;
  currency: string;
  image_url?: string;
  quantity?: number;
}

const CATEGORY_STARTERS = [
  { icon: CakeIcon, label: "Order a cake", message: "Show me birthday cakes" },
  {
    icon: Flower2Icon,
    label: "Send flowers",
    message: "Show me flower bouquets",
  },
  {
    icon: GiftIcon,
    label: "Find a gift",
    message: "I need a gift",
    startJourney: "gift" as const,
  },
];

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

function GenieLoadingBubble() {
  return (
    <Message className="max-w-full" from="assistant">
      <div className="mb-1 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Loader size={14} />
        </span>
        <Shimmer className="text-primary text-xs">Kapruka Genie is thinking…</Shimmer>
      </div>
      <MessageContent className="w-full max-w-full rounded-2xl rounded-tl-sm border border-border border-l-4 border-l-primary bg-card px-4 py-3 shadow-sm">
        <div aria-hidden className="space-y-2.5">
          <div className="h-3.5 w-[92%] animate-pulse rounded-md bg-muted" />
          <div className="h-3.5 w-full animate-pulse rounded-md bg-muted" />
          <div className="h-3.5 w-[78%] animate-pulse rounded-md bg-muted" />
        </div>
      </MessageContent>
    </Message>
  );
}

function shouldShowLoadingBubble(
  status: string,
  messages: ReturnType<typeof useChat>["messages"]
): boolean {
  if (status === "submitted") {
    return true;
  }

  if (status !== "streaming") {
    return false;
  }

  const lastMessage = messages.at(-1);
  if (!lastMessage || lastMessage.role !== "assistant") {
    return true;
  }

  const hasVisibleText = lastMessage.parts.some(
    (part) => part.type === "text" && part.text.trim().length > 0
  );
  const hasCompletedToolOutput = lastMessage.parts.some(
    (part) =>
      part.type.startsWith("tool-") &&
      "state" in part &&
      part.state === "output-available"
  );

  return !hasVisibleText && !hasCompletedToolOutput;
}

export function GenieChat() {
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

  const {
    messages,
    sendMessage,
    status,
    error,
    regenerate,
    addToolResult,
    stop,
  } = useChat({
    transport,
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
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    onError: (err) => {
      logger.error("genie-chat", "useChat stream error", { error: err });
    },
  });

  const language = useShoppingStore((s) => s.language);
  const journey = useShoppingStore((s) => s.journey);
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const errorKey = error ? (error.message || "error") : null;
  const showError = errorKey !== null && errorKey !== dismissedError;

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return;
      }
      if (messages.length === 0) {
        useShoppingStore.getState().setLanguage(detectLanguage(trimmed));
      }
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

  const handleCategoryStart = useCallback(
    (message: string, startJourney?: ChipSelection["startJourney"]) => {
      if (startJourney) {
        useShoppingStore.getState().setJourney(journeyStartState(startJourney));
      }
      send(message);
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
  const showLoadingBubble = shouldShowLoadingBubble(status, messages);
  const lastMessageId = messages.at(-1)?.id;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Conversation>
        <ConversationContent className="mx-auto w-full max-w-2xl">
          {isEmpty ? (
            <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-6 px-2">
              <div className="space-y-3 text-center">
                <div className="kapruka-surface-yellow mx-auto flex size-16 items-center justify-center rounded-2xl shadow-sm">
                  <GiftIcon className="size-8 text-primary" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-semibold text-2xl text-primary tracking-tight">
                    Hi, I&apos;m Kapruka Genie
                  </h2>
                  <p className="mx-auto max-w-md text-muted-foreground text-sm leading-relaxed">
                    Sri Lanka&apos;s largest online shop - cakes, flowers,
                    chocolates, groceries &amp; gifts with island-wide delivery.
                    Tell me what you need and I&apos;ll find it for you.
                  </p>
                </div>
              </div>

              <div className="grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-3">
                {CATEGORY_STARTERS.map((category) => {
                  const Icon = category.icon;
                  return (
                    <button
                      className="flex flex-col items-center gap-2 rounded-xl border border-border border-t-4 border-t-kapruka-yellow bg-card p-4 text-center shadow-sm transition-shadow hover:shadow-md"
                      key={category.label}
                      onClick={() =>
                        handleCategoryStart(
                          category.message,
                          category.startJourney
                        )
                      }
                      type="button"
                    >
                      <span className="bg-kapruka-purple flex size-10 items-center justify-center rounded-full">
                        <Icon className="size-5 text-amber-50" />
                      </span>
                      <span className="font-medium text-primary text-sm">
                        {category.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* <QuickReplyChips
                journey={journey}
                language={language}
                onSelect={handleChipSelect}
                showStarters
              /> */}
            </div>
          ) : (
            <>
              {messages.map((message) => (
                <MessageRenderer
                  isLastMessage={message.id === lastMessageId}
                  key={message.id}
                  message={message}
                  status={status}
                />
              ))}
              {showLoadingBubble && <GenieLoadingBubble />}
            </>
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

      {isEmpty && (
        <div className="mx-auto w-full max-w-2xl">
          <QuickReplyChips
            journey={journey}
            language={language}
            onSelect={handleChipSelect}
            showStarters
          />
        </div>
      )}

      <div className="mx-auto w-full max-w-2xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <PromptInput
          className="rounded-2xl border-border shadow-md ring-primary/30 focus-within:ring-2"
          onSubmit={handleSubmit}
        >
          <PromptInputTextarea placeholder="Ask Kapruka Genie" />
          <PromptInputFooter>
            <PromptInputTools />
            <PromptInputSubmit
              className="kapruka-btn-yellow"
              onStop={stop}
              status={status}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}

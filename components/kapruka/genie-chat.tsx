"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
  type UIMessage,
} from "ai";
import { AlertTriangleIcon, ArrowUpIcon, SquareIcon } from "lucide-react";
import Image from "next/image";
import { nanoid } from "nanoid";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Loader } from "@/components/ai-elements/loader";
import {
  Message
} from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  PromptInput,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { MessageRenderer } from "@/components/kapruka/message-renderer";
import {
  type ChipSelection,
  QuickReplyChips,
} from "@/components/kapruka/quick-reply-chips";
import {
  createConversation,
  saveConversationSnapshot,
} from "@/lib/conversation/client-api";
import type { ConversationRow } from "@/lib/types/conversation";
import { buildShoppingStateSnapshot } from "@/lib/conversation/shopping-snapshot";
import { detectLanguage } from "@/lib/i18n/detect-language";
import { t } from "@/lib/i18n/labels";
import { logger } from "@/lib/logger";
import {
  advanceJourney,
  journeyStartState,
} from "@/lib/journeys/journey-engine";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import type { Product } from "@/lib/types/shopping";
import { cn } from "@/lib/utils";

interface AddToCartInput {
  product_id: string;
  name: string;
  price: number;
  currency: string;
  image_url?: string;
  quantity?: number;
}

export interface GenieChatProps {
  conversationId?: string;
  initialMessages?: UIMessage[];
  isSignedIn?: boolean;
  onMessagesChange?: (messages: UIMessage[]) => void;
  onConversationCreated?: (conversation: ConversationRow) => void;
  onConversationSaved?: () => void;
}

function hasAssistantReply(messages: UIMessage[]): boolean {
  return messages.some((message) => message.role === "assistant");
}

function GenieLoadingBubble() {
  return (
    <Message className="max-w-full" from="assistant">
      <div className="mb-1 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-kapruka-purple text-primary-foreground">
          <Loader size={14} />
        </span>
        <Shimmer className="text-kapruka-purple text-xs">
          Kapruka Genie is thinking…
        </Shimmer>
      </div>
    </Message>
  );
}

function shouldShowLoadingBubble(
  status: string,
  messages: UIMessage[]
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

function GenieHero() {
  return (
    <div className="flex w-full flex-col items-center gap-8 overflow-hidden px-2 py-6">
      <div className="kapruka-hero-glow flex w-full max-w-sm flex-col items-center gap-5">
        <div className="relative flex size-28 items-center justify-center overflow-hidden rounded-3xl border border-border/50 bg-card/60 p-4 shadow-lg backdrop-blur-sm sm:size-32">
          <Image
            alt="Kapruka Genie"
            className="object-contain"
            fill
            sizes="128px"
            src="/logo.png"
            unoptimized
          />
        </div>
        <div className="space-y-2 text-center">
          <h2 className="font-semibold text-2xl text-foreground tracking-tight sm:text-3xl">
            Hi, I&apos;m Kapruka Genie
          </h2>
          <p className="mx-auto max-w-md text-muted-foreground text-sm leading-relaxed">
          Sri Lanka&apos;s largest online shop - cakes, flowers,
          chocolates, groceries &amp; gifts with island-wide delivery.
          Tell me what you need and I&apos;ll find it for you.
          </p>
        </div>
      </div>
    </div>
  );
}

export function GenieChat({
  conversationId,
  initialMessages,
  isSignedIn = false,
  onMessagesChange,
  onConversationCreated,
  onConversationSaved,
}: GenieChatProps) {
  const chatSessionId = useRef(conversationId ?? `local-${nanoid()}`).current;
  const seedMessagesAtMount = useRef(
    Boolean(conversationId && initialMessages && initialMessages.length > 0)
  );
  const persistedConversationIdRef = useRef<string | undefined>(conversationId);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedCountRef = useRef(0);
  const creatingRef = useRef(false);

  useEffect(() => {
    if (conversationId) {
      persistedConversationIdRef.current = conversationId;
    }
  }, [conversationId]);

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
            ...(persistedConversationIdRef.current
              ? { conversationId: persistedConversationIdRef.current }
              : {}),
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
    id: chatSessionId,
    messages: seedMessagesAtMount.current ? initialMessages : undefined,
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

  useEffect(() => {
    onMessagesChange?.(messages);
  }, [messages, onMessagesChange]);

  useEffect(() => {
    if (status !== "ready" || messages.length === 0) {
      return;
    }

    if (!hasAssistantReply(messages)) {
      return;
    }

    if (
      messages.length === lastSavedCountRef.current &&
      lastSavedCountRef.current > 0
    ) {
      return;
    }

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      const snapshot = {
        messages,
        shopping: buildShoppingStateSnapshot(),
        cart: useCartStore.getState().items,
      };

      const persistedId = persistedConversationIdRef.current;
      if (!persistedId) {
        if (!isSignedIn || creatingRef.current) {
          return;
        }
        creatingRef.current = true;
        void createConversation(snapshot)
          .then((conversation) => {
            persistedConversationIdRef.current = conversation.id;
            lastSavedCountRef.current = messages.length;
            onConversationCreated?.(conversation);
            onConversationSaved?.();
          })
          .catch((saveError) => {
            logger.error("genie-chat", "Failed to create conversation", {
              error: saveError,
            });
          })
          .finally(() => {
            creatingRef.current = false;
          });
        return;
      }

      void saveConversationSnapshot(persistedId, snapshot)
        .then(() => {
          lastSavedCountRef.current = messages.length;
          onConversationSaved?.();
        })
        .catch((saveError) => {
          logger.error("genie-chat", "Failed to save conversation", {
            conversationId: persistedId,
            error: saveError,
          });
        });
    }, 600);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [isSignedIn, messages, onConversationCreated, onConversationSaved, status]);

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
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <Conversation className="min-w-0 overflow-x-hidden">
        <ConversationContent
          className={cn(
            "mx-auto w-full min-w-0 max-w-3xl overflow-x-hidden",
            isEmpty && "flex flex-1 flex-col items-center justify-center gap-6"
          )}
        >
          {isEmpty ? (
            <>
              <GenieHero />
              <QuickReplyChips
                journey={journey}
                language={language}
                onSelect={handleChipSelect}
                showStarters
                variant="cloud"
              />
            </>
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
        <ConversationScrollButton className="border-border/60 bg-card/90 backdrop-blur-sm" />
      </Conversation>

      {showError && (
        <div className="mx-auto w-full max-w-3xl px-4 pb-2">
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
        <div className="mx-auto w-full max-w-3xl">
          <QuickReplyChips
            journey={journey}
            language={language}
            onSelect={handleChipSelect}
          />
        </div>
      )}

      <div className="mx-auto w-full min-w-0 max-w-3xl px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <PromptInput
          className="kapruka-input-pill"
          onSubmit={handleSubmit}
        >
          <PromptInputTextarea
            className="min-w-0 text-sm"
            placeholder="Ask Kapruka Genie"
            rows={1}
          />
          <div className="flex shrink-0 items-center pr-1">
            <PromptInputSubmit
              className="kapruka-btn-send size-9"
              onStop={stop}
              status={status}
            >
              {status === "submitted" ? (
                <Spinner className="size-4" />
              ) : status === "streaming" ? (
                <SquareIcon className="size-3.5" />
              ) : (
                <ArrowUpIcon className="size-4" />
              )}
            </PromptInputSubmit>
          </div>
        </PromptInput>
      </div>
    </div>
  );
}

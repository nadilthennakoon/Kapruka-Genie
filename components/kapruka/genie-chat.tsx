"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls, type UIMessage } from "ai";
import { AlertTriangleIcon, ArrowUpIcon, ChevronDownIcon, SquareIcon } from "lucide-react";
import Image from "next/image";
import { nanoid } from "nanoid";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Loader } from "@/components/ai-elements/loader";
import { Message } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { PromptInput, type PromptInputMessage, PromptInputProvider, PromptInputSubmit, PromptInputTextarea, usePromptInputController } from "@/components/ai-elements/prompt-input";
import { SpeechInput } from "@/components/ai-elements/speech-input";
import { MicSelector, MicSelectorContent, MicSelectorEmpty, MicSelectorInput, MicSelectorItem, MicSelectorLabel, MicSelectorList, MicSelectorLanguage } from "@/components/ai-elements/mic-selector";
import { PopoverTrigger } from "@/components/ui/popover";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { heroCopyFromSessionKey } from "@/components/kapruka/hero-copy";
import { HeroStarterChips, type HeroStarterSelection } from "@/components/kapruka/hero-starter-chips";
import { MessageRenderer } from "@/components/kapruka/message-renderer";
import { createConversation, saveConversationSnapshot } from "@/lib/conversation/client-api";
import type { ConversationRow } from "@/lib/types/conversation";
import { buildShoppingStateSnapshot } from "@/lib/conversation/shopping-snapshot";
import { resolveSessionLanguage, resolveSessionLanguageWithUserText } from "@/lib/i18n/resolve-session-language";
import { t } from "@/lib/i18n/labels";
import { journeyStartState } from "@/lib/journeys/journey-engine";
import { logger } from "@/lib/logger";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import type { Product } from "@/lib/types/shopping";
import { useTextareaMultiline } from "@/lib/hooks/use-textarea-multiline";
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
  /** Stable per chat mount — used for hero copy selection (must match SSR + hydration). */
  mountKey: string;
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

const persistedConversationIds = new Map<string, string>();

function getPersistedConversationId(sessionId: string): string | undefined {
  return persistedConversationIds.get(sessionId);
}

function setPersistedConversationId(sessionId: string, id: string): void {
  persistedConversationIds.set(sessionId, id);
}

function GenieLoadingBubble() {
  return (
    <Message className="max-w-full" from="assistant">
      <div className="mb-1 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-kapruka-purple text-primary-foreground">
          <Loader size={14} />
        </span>
        <Shimmer className="text-kapruka-purple text-xs">Kapruka Genie is thinking…</Shimmer>
      </div>
    </Message>
  );
}

function shouldShowLoadingBubble(status: string, messages: UIMessage[]): boolean {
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

  const hasVisibleText = lastMessage.parts.some((part) => part.type === "text" && part.text.trim().length > 0);
  const hasCompletedToolOutput = lastMessage.parts.some((part) => part.type.startsWith("tool-") && "state" in part && part.state === "output-available");

  return !hasVisibleText && !hasCompletedToolOutput;
}

function GenieHero({ sessionKey }: { sessionKey: string }) {
  const copy = useMemo(() => heroCopyFromSessionKey(sessionKey), [sessionKey]);

  return (
    <div className="flex w-full flex-col items-center gap-8 overflow-hidden px-2 py-6">
      <div className="flex w-full max-w-sm flex-col items-center gap-5">
        <div className="relative flex size-28 items-center justify-center overflow-hidden rounded-3xl border border-border/50 bg-card/60 p-4 shadow-lg backdrop-blur-sm sm:size-32">
          <Image alt="Kapruka Genie" className="object-contain" fill sizes="128px" src="/hero-image.png" unoptimized />
        </div>
        <div className="space-y-2 text-center">
          <h2 className="font-semibold text-2xl text-foreground tracking-tight sm:text-3xl">{copy.title}</h2>
          <p className="mx-auto max-w-md text-muted-foreground text-sm leading-relaxed">{copy.subtitle}</p>
        </div>
      </div>
    </div>
  );
}

function VoiceInputBridge({ disabled }: { disabled?: boolean }) {
  const { textInput } = usePromptInputController();
  const [micSelectorOpen, setMicSelectorOpen] = useState(false);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [selectedLanguage, setSelectedLanguage] = useState<string>("en-US");

  // Keep a ref to always access the latest textInput (avoids stale closure
  // when the async transcription resolves after a re-render).
  const textInputRef = useRef(textInput);
  textInputRef.current = textInput;

  const handleTranscription = useCallback((text: string) => {
    const { value, setInput } = textInputRef.current;
    setInput(value ? `${value} ${text}` : text);
  }, []);

  const handleAudioRecorded = useCallback(async (audioBlob: Blob) => {
    try {
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.webm");
      formData.append("language", selectedLanguage);
      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        logger.error("voice-input", "Transcription request failed", {
          status: response.status,
        });
        return "";
      }
      const data = (await response.json()) as { text?: string };
      return data.text ?? "";
    } catch (err) {
      logger.error("voice-input", "Transcription fetch error", { error: err });
      return "";
    }
  }, [selectedLanguage]);

  return (
    <MicSelector 
      onOpenChange={setMicSelectorOpen} 
      onValueChange={setSelectedDeviceId} 
      open={micSelectorOpen} 
      value={selectedDeviceId}
      language={selectedLanguage}
      onLanguageChange={setSelectedLanguage}
    >
      {/* group wrapper — chevron fades in on hover of the whole zone */}
      <div className="group inline-flex items-center gap-0">
        {/* Chevron trigger — hidden until hover, then fades in */}
        <PopoverTrigger asChild>
          <button
            aria-label="Select microphone"
            className={cn(
              "flex size-5 items-center justify-center rounded-full",
              "text-muted-foreground/50 transition-all duration-150",
              "hover:bg-muted hover:text-muted-foreground",
              "opacity-100 sm:opacity-0 sm:group-hover:opacity-100",
              micSelectorOpen && "opacity-100 text-muted-foreground",
              disabled && "pointer-events-none opacity-0",
            )}
            disabled={disabled}
            type="button"
          >
            <ChevronDownIcon className="size-3" />
          </button>
        </PopoverTrigger>

        <SpeechInput
          className="size-9 rounded-full bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
          disabled={disabled}
          onAudioRecorded={handleAudioRecorded}
          onTranscriptionChange={handleTranscription}
          size="icon"
          variant="ghost"
        />
      </div>

      <MicSelectorContent
        className="text-xs"
        popoverOptions={{
          align: "end",
          side: "top",
          sideOffset: 8,
          style: { width: "15rem" },
        }}
      >
        <MicSelectorInput className="text-xs" />
        <MicSelectorList className="text-xs">
          {(devices) =>
            devices.length === 0 ? (
              <MicSelectorEmpty />
            ) : (
              devices.map((device) => (
                <MicSelectorItem className="text-xs" key={device.deviceId} value={device.deviceId}>
                  <MicSelectorLabel device={device} />
                </MicSelectorItem>
              ))
            )
          }
        </MicSelectorList>
        <MicSelectorLanguage />
      </MicSelectorContent>
    </MicSelector>
  );
}

export function GenieChat({ mountKey, conversationId, initialMessages, isSignedIn = false, onMessagesChange, onConversationCreated, onConversationSaved }: GenieChatProps) {
  const [chatSessionId] = useState(() => conversationId ?? `local-${nanoid()}`);
  const [mountMessages] = useState<UIMessage[] | undefined>(() => {
    if (conversationId && initialMessages && initialMessages.length > 0) {
      return initialMessages;
    }
    return undefined;
  });
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedCountRef = useRef(0);
  const creatingRef = useRef(false);

  useEffect(() => {
    if (conversationId) {
      setPersistedConversationId(chatSessionId, conversationId);
    }
  }, [chatSessionId, conversationId]);

  const [transport] = useState(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ id, messages, trigger, messageId }) => {
          const persistedId = getPersistedConversationId(id);
          const shopping = useShoppingStore.getState();
          const language = resolveSessionLanguage(messages, shopping.language);
          useShoppingStore.getState().setLanguage(language);
          return {
            body: {
              id,
              messages,
              trigger,
              messageId,
              shoppingState: {
                ...buildShoppingStateSnapshot(),
                language,
              },
              sessionId: shopping.sessionId,
              ...(persistedId ? { conversationId: persistedId } : {}),
            },
          };
        },
      }),
  );

  const { messages, setMessages, sendMessage, status, error, regenerate, addToolResult, stop } = useChat({
    id: chatSessionId,
    messages: mountMessages,
    transport,
    onToolCall: ({ toolCall }) => {
      if (toolCall.toolName !== "add_to_cart") {
        return;
      }
      const input = toolCall.input as AddToCartInput;
      const cart = useCartStore.getState();
      const alreadyInCart = cart.items.some((item) => item.productId === input.product_id);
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
  const promptInputRef = useRef<HTMLDivElement>(null);
  const inputExpanded = useTextareaMultiline(promptInputRef);
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const errorKey = error ? error.message || "error" : null;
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

    if (messages.length === lastSavedCountRef.current && lastSavedCountRef.current > 0) {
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

      const persistedId = getPersistedConversationId(chatSessionId);
      if (!persistedId) {
        if (!isSignedIn || creatingRef.current) {
          return;
        }
        creatingRef.current = true;
        void createConversation(snapshot)
          .then((conversation) => {
            setPersistedConversationId(chatSessionId, conversation.id);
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
  }, [chatSessionId, isSignedIn, messages, onConversationCreated, onConversationSaved, status]);

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return;
      }
      const nextLanguage = resolveSessionLanguageWithUserText(messages, trimmed, useShoppingStore.getState().language);
      useShoppingStore.getState().setLanguage(nextLanguage);
      sendMessage({ text: trimmed });
    },
    [messages, sendMessage],
  );

  const cartEventTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleCartMutation = (e: Event) => {
      const customEvent = e as CustomEvent<{ action: string; product?: Product }>;
      const { action, product } = customEvent.detail;
      
      if (cartEventTimeoutRef.current) {
        clearTimeout(cartEventTimeoutRef.current);
      }
      
      cartEventTimeoutRef.current = setTimeout(async () => {
        try {
          const res = await fetch("/api/cart-event", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action, product, language: useShoppingStore.getState().language })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.message) {
              setMessages((prev) => [
                ...prev,
                {
                  id: nanoid(),
                  role: "assistant",
                  // We add parts explicitly as standard UIMessage shape
                  parts: [{ type: "text", text: data.message }],
                  metadata: { type: "cart_event", action }
                }
              ]);
            }
          }
        } catch (error) {
          logger.error("genie-chat", "Failed to handle cart mutation", { error });
        }
      }, 1000);
    };

    const handleCheckoutIntent = () => {
      const lang = useShoppingStore.getState().language;
      send(t(lang, "checkoutIntent"));
    };

    window.addEventListener("cart-mutation", handleCartMutation);
    window.addEventListener("checkout-intent", handleCheckoutIntent);
    
    return () => {
      window.removeEventListener("cart-mutation", handleCartMutation);
      window.removeEventListener("checkout-intent", handleCheckoutIntent);
      if (cartEventTimeoutRef.current) clearTimeout(cartEventTimeoutRef.current);
    };
  }, [send, setMessages]);

  const handleHeroStarterSelect = useCallback(
    (selection: HeroStarterSelection) => {
      if (selection.startJourney) {
        useShoppingStore.getState().setJourney(journeyStartState(selection.startJourney));
      }
      send(selection.message);
    },
    [send],
  );

  const handleSubmit = useCallback(
    (message: PromptInputMessage) => {
      send(message.text ?? "");
    },
    [send],
  );

  const isEmpty = messages.length === 0;
  const showLoadingBubble = shouldShowLoadingBubble(status, messages);
  const lastMessageId = messages.at(-1)?.id;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <Conversation className="min-w-0 overflow-x-hidden">
        <ConversationContent className={cn("mx-auto w-full min-w-0 max-w-3xl overflow-x-hidden", isEmpty && "flex flex-1 flex-col items-center justify-center gap-6")}>
          {isEmpty ? (
            <>
              <GenieHero sessionKey={mountKey} />
              <HeroStarterChips onSelect={handleHeroStarterSelect} />
            </>
          ) : (
            <>
              {messages.map((message) => (
                <MessageRenderer isLastMessage={message.id === lastMessageId} key={message.id} message={message} status={status} />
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
              <Button onClick={() => setDismissedError(errorKey)} size="sm" type="button" variant="ghost">
                {t(language, "dismiss")}
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <div className="mx-auto w-full min-w-0 max-w-3xl px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]" ref={promptInputRef}>
        <PromptInputProvider>
          <PromptInput className={cn("kapruka-input-pill", inputExpanded && "kapruka-input-expanded")} onSubmit={handleSubmit}>
            <PromptInputTextarea className="min-w-0 text-sm" placeholder="Ask Kapruka Genie" rows={1} />
            <div className={cn("kapruka-input-actions flex shrink-0 items-center gap-0.5 pr-1", inputExpanded && "items-end pb-0.5")}>
              <VoiceInputBridge disabled={status === "submitted" || status === "streaming"} />
              <PromptInputSubmit className="kapruka-btn-send size-9" onStop={stop} status={status}>
                {status === "submitted" ? <Spinner className="size-4" /> : status === "streaming" ? <SquareIcon className="size-3.5" /> : <ArrowUpIcon className="size-4" />}
              </PromptInputSubmit>
            </div>
          </PromptInput>
        </PromptInputProvider>
        <div className="mt-1.5 text-center text-[10px] sm:text-xs text-muted-foreground/50 select-none">© Kapruka Genie • Built for Kapruka Agent Challenge 2026</div>
      </div>
    </div>
  );
}

"use client";

import { SignInButton, useAuth, UserButton } from "@clerk/nextjs";
import type { UIMessage } from "ai";
import { HistoryIcon, PlusIcon, ShoppingCartIcon } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { CartDrawer } from "@/components/kapruka/cart-drawer";
import { ChatTabs, type ChatTab } from "@/components/kapruka/chat-tabs";
import { GenieChat } from "@/components/kapruka/genie-chat";
import { GenieHistory } from "@/components/kapruka/genie-history";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useGuestChatMigration } from "@/hooks/use-guest-chat-migration";
import {
  fetchConversation,
  fetchConversations,
} from "@/lib/conversation/client-api";
import {
  resetConversationState,
  restoreConversationSnapshot,
} from "@/lib/conversation/restore-snapshot";
import {
  clearSessionActiveConversationId,
  getSessionActiveConversationId,
  setSessionActiveConversationId,
} from "@/lib/conversation/session-storage";
import { cn } from "@/lib/utils";
import { buildShoppingStateSnapshot } from "@/lib/conversation/shopping-snapshot";
import { stashGuestChat } from "@/lib/guest-chat-storage";
import type { CartItem } from "@/lib/types/shopping";
import type { ConversationRow } from "@/lib/types/conversation";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import { useUIStore } from "@/stores/use-ui-store";

export function GenieApp() {
  const language = useShoppingStore((s) => s.language);
  const { isLoaded, isSignedIn } = useAuth();
  const [activeTab, setActiveTab] = useState<ChatTab>("chat");
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [seedMessages, setSeedMessages] = useState<UIMessage[] | undefined>(
    undefined
  );
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [chatMountKey, setChatMountKey] = useState("draft-0");
  const [chatHasMessages, setChatHasMessages] = useState(false);
  const guestSnapshotRef = useRef<{
    messages: UIMessage[];
    shopping: ReturnType<typeof buildShoppingStateSnapshot>;
    cart: CartItem[];
  } | null>(null);

  const cartCount = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0)
  );
  const openCartDrawer = useUIStore((state) => state.openCartDrawer);

  const bumpHistory = useCallback(() => {
    setHistoryRefreshKey((key) => key + 1);
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    const conversation = await fetchConversation(id);
    restoreConversationSnapshot(conversation.shopping, conversation.cart);
    setSeedMessages(conversation.messages);
    setChatHasMessages(conversation.messages.length > 0);
    setActiveConversationId(conversation.id);
    setChatMountKey(conversation.id);
    setSessionActiveConversationId(conversation.id);
    setActiveTab("chat");
  }, []);

  const startNewConversation = useCallback(() => {
    resetConversationState();
    setSeedMessages(undefined);
    setChatHasMessages(false);
    setActiveConversationId(null);
    clearSessionActiveConversationId();
    setChatMountKey(`draft-${Date.now()}`);
    setActiveTab("chat");
  }, []);

  const onLoadExisting = useCallback(async () => {
    const sessionConversationId = getSessionActiveConversationId();
    if (sessionConversationId) {
      try {
        await loadConversation(sessionConversationId);
        return;
      } catch {
        clearSessionActiveConversationId();
      }
    }
    startNewConversation();
  }, [loadConversation, startNewConversation]);

  const onMigrated = useCallback(
    (conversation: ConversationRow) => {
      restoreConversationSnapshot(conversation.shopping, conversation.cart);
      setSeedMessages(conversation.messages);
      setChatHasMessages(conversation.messages.length > 0);
      setActiveConversationId(conversation.id);
      setChatMountKey(conversation.id);
      setSessionActiveConversationId(conversation.id);
      setActiveTab("chat");
      bumpHistory();
    },
    [bumpHistory]
  );

  const getLiveGuestSnapshot = useCallback(() => guestSnapshotRef.current, []);

  useGuestChatMigration({
    isLoaded,
    isSignedIn: isSignedIn ?? false,
    getLiveGuestSnapshot,
    onMigrated,
    onLoadExisting,
  });

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      setActiveConversationId(null);
      setSeedMessages(undefined);
      setChatHasMessages(false);
      clearSessionActiveConversationId();
    }
  }, [isLoaded, isSignedIn]);

  const handleChatMessagesChange = useCallback((messages: UIMessage[]) => {
    setChatHasMessages(messages.length > 0);
    guestSnapshotRef.current = {
      messages,
      shopping: buildShoppingStateSnapshot(),
      cart: useCartStore.getState().items,
    };
  }, []);

  const stashGuestBeforeSignIn = useCallback(() => {
    const snapshot = guestSnapshotRef.current;
    if (snapshot) {
      stashGuestChat(snapshot);
      return;
    }
    stashGuestChat({
      messages: [],
      shopping: buildShoppingStateSnapshot(),
      cart: useCartStore.getState().items,
    });
  }, []);

  const handleNewChat = useCallback(() => {
    startNewConversation();
  }, [startNewConversation]);

  const handleConversationCreated = useCallback(
    (conversation: ConversationRow) => {
      setActiveConversationId(conversation.id);
      setSessionActiveConversationId(conversation.id);
      bumpHistory();
    },
    [bumpHistory]
  );

  const handleSelectConversation = useCallback(
    async (id: string) => {
      await loadConversation(id);
    },
    [loadConversation]
  );

  const handleConversationDeleted = useCallback(
    async (id: string) => {
      bumpHistory();
      if (activeConversationId !== id) {
        return;
      }
      const list = await fetchConversations();
      if (list.length > 0) {
        await loadConversation(list[0].id);
        return;
      }
      startNewConversation();
    },
    [activeConversationId, bumpHistory, loadConversation, startNewConversation]
  );

  const handleConversationSaved = useCallback(() => {
    bumpHistory();
  }, [bumpHistory]);

  const showChatTabs = !chatHasMessages || activeTab === "history";

  return (
    <div className="kapruka-chat-surface flex h-dvh flex-col overflow-hidden text-foreground">
      <div className="flex shrink-0 flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="min-w-0 shrink">
            <div className="inline-flex max-w-full items-center rounded-md bg-kapruka-purple px-2.5 py-1 shadow-sm sm:px-3 sm:py-1.5">
              <Image
                alt="Kapruka Genie"
                className="h-5 w-auto max-w-[5rem] object-contain object-left sm:h-[1.375rem] sm:max-w-[5.75rem] md:h-6 md:max-w-[6.5rem]"
                height={24}
                priority
                src="/main-logo.png"
                unoptimized
                width={104}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              aria-label="Open cart"
              className="kapruka-header-pill relative h-9 gap-2 rounded-full px-3 shadow-none"
              onClick={openCartDrawer}
              size="sm"
              variant="ghost"
            >
              <ShoppingCartIcon className="size-4 shrink-0" />
              <span className="hidden text-sm sm:inline">
                {cartCount > 0 ? `Cart (${cartCount})` : "Cart"}
              </span>
              {cartCount > 0 && (
                <Badge
                  className="kapruka-surface-yellow absolute -right-1 -top-1 size-5 justify-center rounded-full border-0 p-0 text-[10px] tabular-nums sm:hidden"
                  variant="default"
                >
                  {cartCount}
                </Badge>
              )}
            </Button>

            {isSignedIn && !showChatTabs && (
              <Button
                aria-label="Chat history"
                className="kapruka-header-pill h-9 gap-2 rounded-full px-3 shadow-none"
                onClick={() => setActiveTab("history")}
                size="sm"
                variant="ghost"
              >
                <HistoryIcon className="size-4" />
                <span className="hidden text-sm sm:inline">History</span>
              </Button>
            )}

            {isSignedIn ? (
              <Button
                aria-label="New chat"
                className="kapruka-header-pill h-9 gap-2 rounded-full px-3 shadow-none"
                onClick={() => void handleNewChat()}
                size="sm"
                variant="ghost"
              >
                <PlusIcon className="size-4" />
                <span className="hidden text-sm sm:inline">New</span>
              </Button>
            ) : (
              <SignInButton mode="modal">
                <Button
                  aria-label="New chat — sign in required"
                  className="kapruka-header-pill h-9 gap-2 rounded-full px-3 shadow-none"
                  onPointerDown={stashGuestBeforeSignIn}
                  size="sm"
                  variant="ghost"
                >
                  <PlusIcon className="size-4" />
                  <span className="hidden text-sm sm:inline">New</span>
                </Button>
              </SignInButton>
            )}

            {isSignedIn ? (
              <UserButton
                appearance={{
                  elements: { avatarBox: "size-9" },
                }}
              />
            ) : (
              <SignInButton mode="modal">
                <Button
                  className="kapruka-header-pill h-9 rounded-full px-3 text-sm shadow-none"
                  onPointerDown={stashGuestBeforeSignIn}
                  size="sm"
                  variant="ghost"
                >
                  Sign in
                </Button>
              </SignInButton>
            )}

          </div>
        </div>

        {showChatTabs && (
          <ChatTabs active={activeTab} onChange={setActiveTab} />
        )}
      </div>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
            activeTab !== "chat" && "hidden"
          )}
        >
          {isSignedIn ? (
            <GenieChat
              conversationId={activeConversationId ?? undefined}
              initialMessages={seedMessages}
              isSignedIn
              key={chatMountKey}
              onConversationCreated={handleConversationCreated}
              onConversationSaved={handleConversationSaved}
              onMessagesChange={handleChatMessagesChange}
            />
          ) : (
            <GenieChat
              key="guest"
              onMessagesChange={handleChatMessagesChange}
            />
          )}
        </div>
        <div
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
            activeTab !== "history" && "hidden"
          )}
        >
          <GenieHistory
            activeConversationId={activeConversationId}
            isSignedIn={isSignedIn ?? false}
            onBeforeSignIn={stashGuestBeforeSignIn}
            onConversationDeleted={(id) => void handleConversationDeleted(id)}
            onSelectConversation={(id) => void handleSelectConversation(id)}
            refreshKey={historyRefreshKey}
          />
        </div>
      </main>
      <CartDrawer language={language} />
    </div>
  );
}

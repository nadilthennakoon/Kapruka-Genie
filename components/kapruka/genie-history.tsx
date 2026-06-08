"use client";

import { SignInButton } from "@clerk/nextjs";
import {
  HistoryIcon,
  Loader2Icon,
  MessageSquareIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  deleteConversation,
  fetchConversations,
} from "@/lib/conversation/client-api";
import type { ConversationMeta } from "@/lib/types/conversation";
import { cn } from "@/lib/utils";

interface GenieHistoryProps {
  isSignedIn: boolean;
  activeConversationId: string | null;
  refreshKey: number;
  onSelectConversation: (id: string) => void;
  onConversationDeleted: (id: string) => void;
  onBeforeSignIn?: () => void;
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) {
    return "Just now";
  }
  if (diffMins < 60) {
    return `${diffMins}m ago`;
  }
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  return date.toLocaleDateString();
}

function filterConversations(
  conversations: ConversationMeta[],
  query: string
): ConversationMeta[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return conversations;
  }
  return conversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(trimmed)
  );
}

export function GenieHistory({
  isSignedIn,
  activeConversationId,
  refreshKey,
  onSelectConversation,
  onConversationDeleted,
  onBeforeSignIn,
}: GenieHistoryProps) {
  const [conversations, setConversations] = useState<ConversationMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ConversationMeta | null>(
    null
  );
  const [, startTransition] = useTransition();

  const load = useCallback(async () => {
    if (!isSignedIn) {
      return;
    }
    setLoading(true);
    try {
      const list = await fetchConversations();
      setConversations(list);
    } catch {
      setConversations([]);
    } finally {
      setLoading(false);
    }
  }, [isSignedIn]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load, refreshKey, startTransition]);

  const filteredConversations = useMemo(
    () => filterConversations(conversations, searchQuery),
    [conversations, searchQuery]
  );

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    const id = deleteTarget.id;
    setDeletingId(id);
    try {
      await deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      onConversationDeleted(id);
      setDeleteTarget(null);
    } finally {
      setDeletingId(null);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-card/50">
          <HistoryIcon className="size-7 text-muted-foreground" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-medium text-foreground text-lg">No history yet</h2>
          <p className="max-w-sm text-muted-foreground text-sm leading-relaxed">
            Sign in to save your chats, start new conversations, and pick up
            where you left off on any device.
          </p>
        </div>
        <SignInButton mode="modal">
          <Button
            className="kapruka-header-pill rounded-full"
            onPointerDown={onBeforeSignIn}
            size="sm"
          >
            Sign in to save chats
          </Button>
        </SignInButton>
      </div>
    );
  }

  if (loading && conversations.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-card/50">
          <HistoryIcon className="size-7 text-muted-foreground" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-medium text-foreground text-lg">No history yet</h2>
          <p className="max-w-sm text-muted-foreground text-sm leading-relaxed">
            Your past conversations will appear here. Start chatting with
            Kapruka Genie to build your history.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="mx-auto w-full max-w-3xl shrink-0 px-4 pt-3 pb-2">
        <div className="relative">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Search chat history"
            className="h-10 rounded-full border-border/80 bg-card/80 pr-3 pl-9 shadow-sm"
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search chats…"
            type="search"
            value={searchQuery}
          />
        </div>
      </div>

      {filteredConversations.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <SearchIcon className="size-8 text-muted-foreground/60" />
          <p className="font-medium text-foreground text-sm">No matching chats</p>
          <p className="max-w-xs text-muted-foreground text-sm">
            Try a different search term or clear the search to see all
            conversations.
          </p>
          {searchQuery.trim() && (
            <Button
              onClick={() => setSearchQuery("")}
              size="sm"
              type="button"
              variant="outline"
            >
              Clear search
            </Button>
          )}
        </div>
      ) : (
        <ul className="kapruka-chat-scroll mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-4 pb-3">
          {filteredConversations.map((conversation) => {
            const isActive = conversation.id === activeConversationId;
            const isDeleting = deletingId === conversation.id;
            return (
              <li
                key={conversation.id}
                className={cn(
                  "kapruka-history-item group mb-2 flex w-full items-center gap-1 rounded-xl",
                  isActive && "kapruka-history-item-active"
                )}
              >
                <button
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-3 text-left"
                  onClick={() => onSelectConversation(conversation.id)}
                  type="button"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg",
                      isActive
                        ? "bg-kapruka-purple text-primary-foreground"
                        : "bg-kapruka-purple/10 text-kapruka-purple"
                    )}
                  >
                    <MessageSquareIcon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground text-sm">
                      {conversation.title}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {formatRelativeTime(conversation.updated_at)}
                    </p>
                  </span>
                </button>
                <Button
                  aria-label="Delete conversation"
                  className="mr-1 size-8 shrink-0 opacity-100 transition-opacity focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                  disabled={isDeleting}
                  onClick={(event) => {
                    event.stopPropagation();
                    setDeleteTarget(conversation);
                  }}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  {isDeleting ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <Trash2Icon className="size-4" />
                  )}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        onOpenChange={(open) => {
          if (!open && !deletingId) {
            setDeleteTarget(null);
          }
        }}
        open={deleteTarget !== null}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete conversation?</DialogTitle>
            <DialogDescription>
              {deleteTarget ? (
                <>
                  This will permanently delete{" "}
                  <span className="font-medium text-foreground">
                    {deleteTarget.title}
                  </span>
                  . This action cannot be undone.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              disabled={deletingId !== null}
              onClick={() => setDeleteTarget(null)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={deletingId !== null}
              onClick={() => void confirmDelete()}
              type="button"
              variant="destructive"
            >
              {deletingId ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Deleting…
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

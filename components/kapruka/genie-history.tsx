"use client";

import { SignInButton } from "@clerk/nextjs";
import { HistoryIcon, Loader2Icon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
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
    void load();
  }, [load, refreshKey]);

  const handleDelete = async (id: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!confirm("Delete this conversation?")) {
      return;
    }
    setDeletingId(id);
    try {
      await deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      onConversationDeleted(id);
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
      <ul className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-4 py-3">
        {conversations.map((conversation) => {
          const isActive = conversation.id === activeConversationId;
          const isDeleting = deletingId === conversation.id;
          return (
            <li
              key={conversation.id}
              className={cn(
                "group mb-1 flex w-full items-center gap-1 rounded-xl border transition-colors",
                isActive
                  ? "border-kapruka-purple/40 bg-kapruka-purple/10"
                  : "border-transparent bg-card/40 hover:border-border/60 hover:bg-card/80"
              )}
            >
              <button
                className="min-w-0 flex-1 rounded-xl px-4 py-3 text-left"
                onClick={() => onSelectConversation(conversation.id)}
                type="button"
              >
                <p className="truncate font-medium text-foreground text-sm">
                  {conversation.title}
                </p>
                <p className="text-muted-foreground text-xs">
                  {formatRelativeTime(conversation.updated_at)}
                </p>
              </button>
              <Button
                aria-label="Delete conversation"
                className="mr-1 size-8 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                disabled={isDeleting}
                onClick={(event) => handleDelete(conversation.id, event)}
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
    </div>
  );
}

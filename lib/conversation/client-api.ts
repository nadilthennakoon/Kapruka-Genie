"use client";

import type {
  ConversationMeta,
  ConversationRow,
  CreateConversationInput,
  SaveConversationInput,
} from "@/lib/types/conversation";

export async function fetchConversations(): Promise<ConversationMeta[]> {
  const res = await fetch("/api/conversations");
  if (!res.ok) {
    throw new Error("Failed to load conversations");
  }
  const data = (await res.json()) as { conversations: ConversationMeta[] };
  return data.conversations;
}

export async function fetchConversation(
  id: string
): Promise<ConversationRow> {
  const res = await fetch(`/api/conversations/${id}`);
  if (!res.ok) {
    throw new Error("Failed to load conversation");
  }
  const data = (await res.json()) as { conversation: ConversationRow };
  return data.conversation;
}

export async function createConversation(
  input: CreateConversationInput = {}
): Promise<ConversationRow> {
  const res = await fetch("/api/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error("Failed to create conversation");
  }
  const data = (await res.json()) as { conversation: ConversationRow };
  return data.conversation;
}

export async function deleteConversation(id: string): Promise<void> {
  const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error("Failed to delete conversation");
  }
}

export async function saveConversationSnapshot(
  id: string,
  input: SaveConversationInput
): Promise<void> {
  const res = await fetch(`/api/conversations/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error("Failed to save conversation");
  }
}

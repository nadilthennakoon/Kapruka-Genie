import { getSupabaseAdmin } from "@/lib/supabase/server";
import { generateConversationTitle } from "@/lib/conversation/generate-title";
import { DEFAULT_TITLE, needsTitleGeneration } from "@/lib/conversation/title";
import { logger } from "@/lib/logger";
import type {
  ConversationMeta,
  ConversationRow,
  CreateConversationInput,
  SaveConversationInput,
} from "@/lib/types/conversation";

const SCOPE = "conversation-store";

function requireClient() {
  const client = getSupabaseAdmin();
  if (!client) {
    throw new Error("Supabase is not configured.");
  }
  return client;
}

export async function listConversations(
  userId: string
): Promise<ConversationMeta[]> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("id, title, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    logger.error(SCOPE, "list failed", { userId, error });
    throw error;
  }

  return (data ?? []) as ConversationMeta[];
}

export async function getConversation(
  userId: string,
  conversationId: string
): Promise<ConversationRow | null> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    logger.error(SCOPE, "get failed", { userId, conversationId, error });
    throw error;
  }

  return (data as ConversationRow | null) ?? null;
}

export async function createConversation(
  userId: string,
  input: CreateConversationInput = {}
): Promise<ConversationRow> {
  const supabase = requireClient();
  const messages = input.messages ?? [];
  const title =
    input.title ??
    (messages.length > 0
      ? await generateConversationTitle(messages)
      : DEFAULT_TITLE);

  const { data, error } = await supabase
    .from("conversations")
    .insert({
      user_id: userId,
      title,
      messages,
      shopping: input.shopping ?? null,
      cart: input.cart ?? [],
    })
    .select("*")
    .single();

  if (error) {
    logger.error(SCOPE, "create failed", { userId, error });
    throw error;
  }

  return data as ConversationRow;
}

export async function saveConversation(
  userId: string,
  conversationId: string,
  input: SaveConversationInput
): Promise<void> {
  const supabase = requireClient();
  const existing = await getConversation(userId, conversationId);
  if (!existing) {
    throw new Error("Conversation not found.");
  }

  const title =
    input.title ??
    (needsTitleGeneration(existing.title, input.messages)
      ? await generateConversationTitle(input.messages)
      : existing.title);

  const { error } = await supabase
    .from("conversations")
    .update({
      messages: input.messages,
      shopping: input.shopping,
      cart: input.cart,
      title,
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId)
    .eq("user_id", userId);

  if (error) {
    logger.error(SCOPE, "save failed", { userId, conversationId, error });
    throw error;
  }
}

export async function updateConversationTitle(
  userId: string,
  conversationId: string,
  title: string
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from("conversations")
    .update({ title, updated_at: new Date().toISOString() })
    .eq("id", conversationId)
    .eq("user_id", userId);

  if (error) {
    logger.error(SCOPE, "update title failed", {
      userId,
      conversationId,
      error,
    });
    throw error;
  }
}

export async function deleteConversation(
  userId: string,
  conversationId: string
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", conversationId)
    .eq("user_id", userId);

  if (error) {
    logger.error(SCOPE, "delete failed", { userId, conversationId, error });
    throw error;
  }
}

import { auth } from "@clerk/nextjs/server";
import {
  createConversation,
  listConversations,
} from "@/lib/conversation/supabase-conversation-store";
import { logger, newErrorId } from "@/lib/logger";
import type { CreateConversationInput } from "@/lib/types/conversation";

const SCOPE = "api/conversations";

export const runtime = "nodejs";

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const conversations = await listConversations(userId);
    return Response.json({ conversations });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "GET failed", { errorId, userId, error });
    return Response.json(
      { error: "Failed to load conversations.", errorId },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: CreateConversationInput = {};
  try {
    body = (await req.json()) as CreateConversationInput;
  } catch {
    // Empty body is valid — creates a blank conversation.
  }

  try {
    const conversation = await createConversation(userId, body);
    return Response.json({ conversation });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "POST failed", { errorId, userId, error });
    return Response.json(
      { error: "Failed to create conversation.", errorId },
      { status: 500 }
    );
  }
}

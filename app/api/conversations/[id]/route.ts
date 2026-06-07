import { auth } from "@clerk/nextjs/server";
import {
  deleteConversation,
  getConversation,
  saveConversation,
  updateConversationTitle,
} from "@/lib/conversation/supabase-conversation-store";
import { logger, newErrorId } from "@/lib/logger";
import type { SaveConversationInput } from "@/lib/types/conversation";

const SCOPE = "api/conversations/[id]";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, context: RouteContext) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const conversation = await getConversation(userId, id);
    if (!conversation) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    return Response.json({ conversation });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "GET failed", { errorId, userId, id, error });
    return Response.json(
      { error: "Failed to load conversation.", errorId },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request, context: RouteContext) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  let body: SaveConversationInput;
  try {
    body = (await req.json()) as SaveConversationInput;
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }

  try {
    await saveConversation(userId, id, body);
    return Response.json({ ok: true });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "PUT failed", { errorId, userId, id, error });
    return Response.json(
      { error: "Failed to save conversation.", errorId },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  let body: { title?: string } = {};
  try {
    body = (await req.json()) as { title?: string };
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }

  if (!body.title?.trim()) {
    return Response.json({ error: "Title is required" }, { status: 400 });
  }

  try {
    await updateConversationTitle(userId, id, body.title.trim());
    return Response.json({ ok: true });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "PATCH failed", { errorId, userId, id, error });
    return Response.json(
      { error: "Failed to update conversation.", errorId },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    await deleteConversation(userId, id);
    return Response.json({ ok: true });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "DELETE failed", { errorId, userId, id, error });
    return Response.json(
      { error: "Failed to delete conversation.", errorId },
      { status: 500 }
    );
  }
}

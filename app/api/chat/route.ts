import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { getGenieModel } from "@/lib/ai/model";
import { loadKaprukaTools } from "@/lib/ai/mcp-client";
import { buildSystemPrompt } from "@/lib/ai/system-prompt";
import { getSessionStore } from "@/lib/session";
import { logger, newErrorId } from "@/lib/logger";
import type { ShoppingState } from "@/lib/types/shopping";

const SCOPE = "api/chat";

/**
 * TODO — Architecture: Kapruka Genie chat endpoint.
 *
 * Docs: https://sdk.vercel.ai/docs/ai-sdk-core (streamText, tools, multi-step)
 *       https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools (MCP tools over HTTP)
 *
 * Pipeline:
 *   client (useChat) --> POST { messages, shoppingState, sessionId }
 *     --> open Kapruka MCP client + load 7 typed tools
 *     --> streamText(Vertex Gemini, system prompt w/ shoppingState, tools)
 *     --> stopWhen: stepCountIs(8) enables search -> get_product -> check_delivery chains
 *     --> onFinish: close MCP client + persist session state to Vercel KV
 *     --> toUIMessageStreamResponse() streams parts back to the client renderer
 *
 * Runs on the Node.js runtime because the Vertex provider depends on
 * `google-auth-library`, which is not Edge-compatible.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

interface ChatRequestBody {
  messages: UIMessage[];
  shoppingState?: Partial<ShoppingState>;
  sessionId?: string;
}

export async function POST(req: Request) {
  const errorId = newErrorId();
  let messages: UIMessage[];
  let shoppingState: Partial<ShoppingState> | undefined;
  let sessionId: string | undefined;

  try {
    ({ messages, shoppingState, sessionId } =
      (await req.json()) as ChatRequestBody);
  } catch (error) {
    logger.error(SCOPE, "Failed to parse request body", { errorId, error });
    return Response.json(
      { error: "Invalid request body.", errorId },
      { status: 400 }
    );
  }

  try {
    const { mcpClient, tools } = await loadKaprukaTools();

    let closed = false;
    const closeClient = async () => {
      if (closed) {
        return;
      }
      closed = true;
      try {
        await mcpClient.close();
      } catch (error) {
        logger.error(SCOPE, "Failed to close MCP client", { error });
      }
    };

    const result = streamText({
      model: getGenieModel(),
      system: buildSystemPrompt(shoppingState),
      messages: await convertToModelMessages(messages),
      tools,
      stopWhen: stepCountIs(8),
      onFinish: async ({ finishReason }) => {
        await closeClient();
        logger.info(SCOPE, "Chat stream finished", {
          finishReason,
          sessionId,
          toolCount: Object.keys(tools).length,
        });
        if (sessionId && shoppingState) {
          try {
            await getSessionStore().save(sessionId, shoppingState);
          } catch (error) {
            logger.error(SCOPE, "Failed to persist session state", {
              sessionId,
              error,
            });
          }
        }
      },
      onError: async ({ error }) => {
        // Ensure the MCP transport is released even if streaming errors.
        logger.error(SCOPE, "Chat stream error", { errorId, sessionId, error });
        await closeClient();
      },
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    logger.error(SCOPE, "Chat request failed before streaming", {
      errorId,
      sessionId,
      error,
    });
    return Response.json(
      { error: "Sorry, the Genie is unavailable right now.", errorId },
      { status: 500 }
    );
  }
}

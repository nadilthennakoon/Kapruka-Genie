import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { getGenieModel } from "@/lib/ai/model";
import { loadKaprukaTools } from "@/lib/ai/mcp-client";
import { buildSystemPrompt } from "@/lib/ai/system-prompt";
import { getSessionStore } from "@/lib/session";
import type { ShoppingState } from "@/lib/types/shopping";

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
  const { messages, shoppingState, sessionId } =
    (await req.json()) as ChatRequestBody;

  const { mcpClient, tools } = await loadKaprukaTools();

  let closed = false;
  const closeClient = async () => {
    if (closed) {
      return;
    }
    closed = true;
    await mcpClient.close();
  };

  const result = streamText({
    model: getGenieModel(),
    system: buildSystemPrompt(shoppingState),
    messages: await convertToModelMessages(messages),
    tools,
    stopWhen: stepCountIs(8),
    onFinish: async () => {
      await closeClient();
      if (sessionId && shoppingState) {
        await getSessionStore().save(sessionId, shoppingState);
      }
    },
    onError: async () => {
      // Ensure the MCP transport is released even if streaming errors.
      await closeClient();
    },
  });

  return result.toUIMessageStreamResponse();
}

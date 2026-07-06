import { auth } from "@clerk/nextjs/server";
import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  tool,
  type UIMessage,
} from "ai";
import { z } from "zod";
import {
  wrapKaprukaToolsWithCache,
  type ProductCacheState,
} from "@/lib/ai/cached-mcp-tools";
import { getGenieModel } from "@/lib/ai/model";
import { loadKaprukaTools } from "@/lib/ai/mcp-client";
import { buildSystemPrompt, getActiveSkillIds } from "@/lib/ai/system-prompt";
import {
  CONV_CACHE_TTL_SECONDS,
  convCacheKey,
  emptyProductSearchCache,
  loadProductSearchCache,
  saveProductSearchCache,
  USER_CACHE_TTL_SECONDS,
  userCacheKey,
} from "@/lib/cache/product-search-cache";
import { getMessageText } from "@/lib/i18n/get-message-text";
import { resolveSessionLanguage } from "@/lib/i18n/resolve-session-language";
import { checkMessage } from "@/lib/moderation/content-moderator";
import { createBlockedChatResponse } from "@/lib/moderation/blocked-response";
import { getUserProfile } from "@/lib/profile/supabase-profile-store";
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
  conversationId?: string;
}

/**
 * Client-side cart tool. It has NO `execute`, so the AI SDK forwards the call to
 * the browser, where `GenieChat`'s `onToolCall` adds the product to the Zustand
 * cart (skipping items already present) and returns the result. This lets the
 * agent guarantee a product is in the cart before guiding the user to checkout
 * or calling `kapruka_create_order`.
 */
const addToCartTool = tool({
  description:
    "Add a product to the customer's shopping cart before checkout/order. " +
    "Only call this for a product the customer wants to buy that is NOT already " +
    "in the cart (the current cart contents are listed in the shopping state). " +
    "Provide the product's catalog id, name, price, and currency.",
  inputSchema: z.object({
    product_id: z.string().describe("The catalog product id."),
    name: z.string().describe("The product display name."),
    price: z.number().describe("Unit price as a number, e.g. 4500."),
    currency: z.string().describe("Currency code, usually 'LKR'."),
    image_url: z.string().optional().describe("Product image URL, if known."),
    quantity: z
      .number()
      .optional()
      .describe("Quantity to add. Defaults to 1 if omitted."),
  }),
});

function getLatestUserMessageText(messages: UIMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role === "user") {
      return getMessageText(message);
    }
  }
  return "";
}

async function persistProductCaches(cacheState: ProductCacheState): Promise<void> {
  const tasks: Promise<void>[] = [];

  if (cacheState.l1Dirty) {
    tasks.push(
      saveProductSearchCache(
        convCacheKey(cacheState.convKey),
        cacheState.l1,
        CONV_CACHE_TTL_SECONDS
      )
    );
  }

  if (cacheState.l2Dirty && cacheState.userId && cacheState.l2) {
    tasks.push(
      saveProductSearchCache(
        userCacheKey(cacheState.userId),
        cacheState.l2,
        USER_CACHE_TTL_SECONDS
      )
    );
  }

  await Promise.all(tasks);
}

export async function POST(req: Request) {
  const errorId = newErrorId();
  let messages: UIMessage[];
  let shoppingState: Partial<ShoppingState> | undefined;
  let sessionId: string | undefined;
  let conversationId: string | undefined;

  try {
    ({ messages, shoppingState, sessionId, conversationId } =
      (await req.json()) as ChatRequestBody);
  } catch (error) {
    logger.error(SCOPE, "Failed to parse request body", { errorId, error });
    return Response.json(
      { error: "Invalid request body.", errorId },
      { status: 400 }
    );
  }

  try {
    const resolvedLanguage = resolveSessionLanguage(
      messages,
      shoppingState?.language
    );
    shoppingState = { ...shoppingState, language: resolvedLanguage };

    const latestUserText = getLatestUserMessageText(messages);
    const moderation = checkMessage(latestUserText);
    if (moderation.isBlocked) {
      logger.warn(SCOPE, "Message blocked by content moderation", {
        sessionId,
        conversationId,
        detectedLanguage: moderation.detectedLanguage,
        matchCount: moderation.matchedWords.length,
      });
      return createBlockedChatResponse(resolvedLanguage);
    }

    const { userId: clerkUserId } = await auth();
    const userId = clerkUserId ?? undefined;
    const savedProfile = userId ? await getUserProfile(userId) : null;

    const cacheKey = conversationId ?? sessionId;
    const cacheState: ProductCacheState = {
      convKey: cacheKey ?? "anonymous",
      userId,
      l1: cacheKey
        ? await loadProductSearchCache(convCacheKey(cacheKey))
        : emptyProductSearchCache(),
      l2: userId
        ? await loadProductSearchCache(userCacheKey(userId))
        : null,
      l1Dirty: false,
      l2Dirty: false,
    };

    const { mcpClient, tools: mcpTools } = await loadKaprukaTools();
    const cachedMcpTools = wrapKaprukaToolsWithCache(mcpTools, cacheState);
    const tools = { ...cachedMcpTools, add_to_cart: addToCartTool };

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

    const activeSkillIds = getActiveSkillIds({
      shoppingState,
      latestUserMessage: latestUserText,
      messageCount: messages.length,
    });
    logger.info(SCOPE, "Skills activated", {
      sessionId,
      skillCount: activeSkillIds.length,
      activeSkills: activeSkillIds,
    });

    const result = streamText({
      model: getGenieModel(),
      system: buildSystemPrompt(shoppingState, {
        savedProfile,
        convProductCache: cacheState.l1,
        userProductCache: cacheState.l2,
        latestUserMessage: latestUserText,
        messageCount: messages.length,
      }),
      messages: await convertToModelMessages(messages),
      tools,
      stopWhen: stepCountIs(8),
      onFinish: async ({ finishReason }) => {
        await closeClient();
        logger.info(SCOPE, "Chat stream finished", {
          finishReason,
          sessionId,
          conversationId,
          toolCount: Object.keys(tools).length,
        });
        try {
          await persistProductCaches(cacheState);
        } catch (error) {
          logger.error(SCOPE, "Failed to persist product search cache", {
            sessionId,
            conversationId,
            error,
          });
        }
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
        try {
          await persistProductCaches(cacheState);
        } catch (persistError) {
          logger.error(SCOPE, "Failed to persist product search cache on error", {
            sessionId,
            error: persistError,
          });
        }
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

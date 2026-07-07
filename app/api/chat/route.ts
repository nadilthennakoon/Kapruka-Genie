import { auth } from "@clerk/nextjs/server";
import {
  convertToModelMessages,
  tool,
  type Tool,
  type UIMessage,
} from "ai";
import { z } from "zod";
import {
  wrapKaprukaToolsWithCache,
  type ProductCacheState,
} from "@/lib/ai/cached-mcp-tools";
import { loadKaprukaTools } from "@/lib/ai/mcp-client";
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

// Subagent imports
import { classifyIntent } from "@/lib/ai/agents/supervisor";
import { runProductDiscovery } from "@/lib/ai/agents/product-discovery";
import { runDeliveryCheck } from "@/lib/ai/agents/delivery-check";
import { runCheckout } from "@/lib/ai/agents/checkout";
import { runOrderTracking } from "@/lib/ai/agents/order-tracking";
import type { AgentName, SubAgentContext } from "@/lib/ai/agents/types";

const SCOPE = "api/chat";

/**
 * Kapruka Genie — Supervisor chat endpoint (subagent architecture).
 *
 * Pipeline:
 *   client (useChat) --> POST { messages, shoppingState, sessionId }
 *     --> cross-cutting: auth, moderation, cache, profile, MCP
 *     --> classifyIntent() — LLM routing to one of 4 subagents
 *     --> subagent.run(ctx) — streams response with its tool subset
 *     --> toUIMessageStreamResponse() streams parts back to the client
 *     --> onFinish: close MCP + persist caches + session to KV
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

/**
 * Build the tool subset for a given agent from the full cached MCP tool set.
 *
 * Tool assignment rationale:
 * - product_discovery: search + detail + add_to_cart (users add to cart while browsing;
 *   core-tools skill describes add_to_cart so it must be registered here too)
 * - delivery_check: check_delivery + list_cities
 * - checkout: add_to_cart + check_delivery + list_cities + create_order
 *   (flow-checkout requires delivery validation BEFORE create_order; all four needed)
 * - order_tracking: track_order only
 */
function buildToolSubset(
  agentName: AgentName,
  cachedMcpTools: Record<string, Tool>
): Record<string, Tool> {
  switch (agentName) {
    case "product_discovery": {
      const subset: Record<string, Tool> = {};
      if (cachedMcpTools.kapruka_search_products) {
        subset.kapruka_search_products = cachedMcpTools.kapruka_search_products;
      }
      if (cachedMcpTools.kapruka_get_product) {
        subset.kapruka_get_product = cachedMcpTools.kapruka_get_product;
      }
      // add_to_cart is needed here: core-tools describes it to the model and
      // users naturally add products to cart during discovery.
      subset.add_to_cart = addToCartTool;
      return subset;
    }

    case "delivery_check": {
      const subset: Record<string, Tool> = {};
      if (cachedMcpTools.kapruka_check_delivery) {
        subset.kapruka_check_delivery = cachedMcpTools.kapruka_check_delivery;
      }
      if (cachedMcpTools.kapruka_list_delivery_cities) {
        subset.kapruka_list_delivery_cities = cachedMcpTools.kapruka_list_delivery_cities;
      }
      return subset;
    }

    case "checkout": {
      const subset: Record<string, Tool> = {};
      // add_to_cart: confirm cart items before ordering.
      subset.add_to_cart = addToCartTool;
      // check_delivery + list_cities: flow-checkout requires delivery validation
      // before calling create_order — must be registered or the model errors.
      if (cachedMcpTools.kapruka_check_delivery) {
        subset.kapruka_check_delivery = cachedMcpTools.kapruka_check_delivery;
      }
      if (cachedMcpTools.kapruka_list_delivery_cities) {
        subset.kapruka_list_delivery_cities = cachedMcpTools.kapruka_list_delivery_cities;
      }
      if (cachedMcpTools.kapruka_create_order) {
        subset.kapruka_create_order = cachedMcpTools.kapruka_create_order;
      }
      return subset;
    }

    case "order_tracking": {
      const subset: Record<string, Tool> = {};
      if (cachedMcpTools.kapruka_track_order) {
        subset.kapruka_track_order = cachedMcpTools.kapruka_track_order;
      }
      return subset;
    }
  }
}

// ---------------------------------------------------------------------------
// Agent dispatcher
// ---------------------------------------------------------------------------

function dispatchToAgent(agentName: AgentName, ctx: SubAgentContext) {
  switch (agentName) {
    case "product_discovery":
      return runProductDiscovery(ctx);
    case "delivery_check":
      return runDeliveryCheck(ctx);
    case "checkout":
      return runCheckout(ctx);
    case "order_tracking":
      return runOrderTracking(ctx);
  }
}

// ---------------------------------------------------------------------------
// POST handler — the supervisor
// ---------------------------------------------------------------------------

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
    // -----------------------------------------------------------------------
    // Cross-cutting: language, moderation, auth, profile, cache
    // -----------------------------------------------------------------------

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

    // -----------------------------------------------------------------------
    // MCP client — shared across all subagents for this request
    // -----------------------------------------------------------------------

    const { mcpClient, tools: mcpTools } = await loadKaprukaTools();
    const cachedMcpTools = wrapKaprukaToolsWithCache(mcpTools, cacheState);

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

    // -----------------------------------------------------------------------
    // Supervisor: classify intent → pick subagent
    // -----------------------------------------------------------------------

    const agentName = await classifyIntent(latestUserText, shoppingState, {
      sessionId,
      conversationId,
    });

    logger.info(SCOPE, "Routing to agent", {
      agentName,
      sessionId,
      conversationId,
    });

    // -----------------------------------------------------------------------
    // Build tool subset for the chosen agent
    // -----------------------------------------------------------------------

    const agentTools = buildToolSubset(agentName, cachedMcpTools);

    // -----------------------------------------------------------------------
    // Build SubAgentContext and dispatch
    // -----------------------------------------------------------------------

    const modelMessages = await convertToModelMessages(messages);

    const ctx: SubAgentContext = {
      messages: modelMessages,
      shoppingState,
      savedProfile,
      convProductCache: cacheState.l1,
      userProductCache: cacheState.l2,
      tools: agentTools,
      latestUserMessage: latestUserText,
      messageCount: messages.length,
      sessionId,
      conversationId,
    };

    const result = dispatchToAgent(agentName, ctx);

    // -----------------------------------------------------------------------
    // Attach lifecycle hooks at the supervisor level
    // -----------------------------------------------------------------------

    // Fire-and-forget lifecycle: close MCP, persist caches + session.
    // Wrapped in Promise.resolve because finishReason is PromiseLike.
    void Promise.resolve(result.finishReason).then(async (finishReason) => {
      await closeClient();
      logger.info(SCOPE, "Chat stream finished", {
        finishReason,
        agentName,
        sessionId,
        conversationId,
        toolCount: Object.keys(agentTools).length,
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
    }).catch(async (error: unknown) => {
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


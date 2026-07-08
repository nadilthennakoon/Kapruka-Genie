/**
 * Supervisor — LLM-based intent classifier for the subagent architecture.
 *
 * Uses a lightweight `generateText` call (same Gemini model, no tools) to
 * read the latest user message + shopping state summary and decide which
 * of the 4 subagents should handle the request.
 *
 * The classification prompt includes fast-path hints (e.g. order number
 * regex → order_tracking) so the LLM can shortcut obvious cases.
 *
 * Fallback: ambiguous or multi-domain → product_discovery.
 */

import { generateText } from "ai";
import { getGenieModel } from "@/lib/ai/model";
import { logger } from "@/lib/logger";
import type { ShoppingState } from "@/lib/types/shopping";
import { AGENT_NAMES, type AgentName } from "./types";

const SCOPE = "agent/supervisor";

// ---------------------------------------------------------------------------
// Classification prompt
// ---------------------------------------------------------------------------

function buildClassificationPrompt(
  latestMessage: string,
  state?: Partial<ShoppingState>
): string {
  const journeyType = state?.journey?.type ?? "none";
  const cartCount = (state?.cart ?? []).reduce(
    (n, i) => n + i.quantity,
    0
  );
  const hasDeliveryCity = !!state?.deliveryCity;

  return `You are a routing classifier for Kapruka Genie, a Sri Lankan shopping assistant.

Your ONLY job is to read the customer's latest message and decide which specialist agent handles it.

## Agents

1. **product_discovery** — product search, browsing, recommendations, gift/cake/flower shopping journeys, general conversation, greetings, questions about Kapruka's catalog. This is the DEFAULT when unsure.
2. **delivery_check** — checking if delivery is available to a city/date, listing delivery cities, delivery fees, shipping questions. NOT order placement.
3. **checkout** — adding items to cart, proceeding to checkout, placing an order, payment, using saved delivery profile, order creation. Only when the customer is ready to buy.
4. **order_tracking** — tracking an existing order, checking order status, "where is my order" questions. Requires an order number or clear tracking intent.

## Fast-path rules

- If the message contains an order number pattern (digits, e.g. "#12345", "order 67890", "KAP-12345"), route to **order_tracking**.
- If the cart has items (${cartCount} item(s)) AND the message mentions checkout/buy/order/pay/purchase, route to **checkout**.
- If the message is primarily about delivery availability, shipping, or courier (and NOT about ordering), route to **delivery_check**.
- For everything else — product search, browsing, gifts, greetings, general questions — route to **product_discovery**.

## Context

- Active journey: ${journeyType}
- Cart items: ${cartCount}
- Has delivery city: ${hasDeliveryCity}

## Customer's latest message

"${latestMessage}"

## Response

Reply with EXACTLY ONE of these values, nothing else:
product_discovery
delivery_check
checkout
order_tracking`;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const VALID_AGENTS = new Set<string>(AGENT_NAMES);

function isValidAgent(value: string): value is AgentName {
  return VALID_AGENTS.has(value);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Classify the user's intent and return the name of the subagent that
 * should handle the request.
 *
 * Uses a single `generateText` call (no streaming, no tools) — typically
 * completes in <500ms and uses minimal tokens.
 *
 * Falls back to `product_discovery` if classification fails or returns
 * an unrecognized value.
 */
export async function classifyIntent(
  latestMessage: string,
  state?: Partial<ShoppingState>,
  options?: { sessionId?: string; conversationId?: string }
): Promise<AgentName> {
  const prompt = buildClassificationPrompt(latestMessage, state);

  try {
    const { text } = await generateText({
      model: getGenieModel(),
      system: prompt,
      messages: [{ role: "user", content: latestMessage }],
    });

    const cleaned = text.trim().toLowerCase().replace(/[^a-z_]/g, "");

    if (isValidAgent(cleaned)) {
      logger.info(SCOPE, "Intent classified", {
        agent: cleaned,
        sessionId: options?.sessionId,
        conversationId: options?.conversationId,
      });
      return cleaned;
    }

    logger.warn(SCOPE, "Unrecognized classification result, falling back", {
      rawText: text,
      cleaned,
      sessionId: options?.sessionId,
    });
    return "product_discovery";
  } catch (error) {
    logger.error(SCOPE, "Classification failed, falling back to product_discovery", {
      error,
      sessionId: options?.sessionId,
    });
    return "product_discovery";
  }
}
